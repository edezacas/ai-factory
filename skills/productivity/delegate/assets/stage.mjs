#!/usr/bin/env node
// Closes a stage in one call: runs the gate and the scope check, and only if both pass
// records the stage in PROGRESS.md and commits the checked files. On a failure it commits nothing
// and the scripts' output says why. Run it from the project root; USAGE has the forms.
// The gate runs only the steps whose paths changed, or all of them when the user reviews after this stage.
// The review note distinguishes a correction requested by a person from a failed check.
// Exit code: 0 done, 1 not closed, 2 wrong usage or a plan or progress file it cannot use.
import { spawnSync, execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { readStages, findStage, readNotes, readProgress, closeStage, withQuestion, withoutQuestion } from './progress.mjs';

const LOG = '.harness/log.jsonl';
const self = `node "${fileURLToPath(import.meta.url)}"`;
const USAGE = `usage, to close a stage (only commit is required, omit unused lines):
${self} "<task file>" --notes <<'EOF'
commit: <subject>
decision <user|implementer>: <decision and its reason>
behaviour <user|main>: <chosen behaviour and why it was accepted>
untested: <what no test covers>
review <main|user>: <reason sent back>
answer: <user's answer after two failed rounds>
<a Git trailer, only if your instructions for commits ask for one>
EOF
usage, to hold a stage:
${self} --hold "<task file>" <<'EOF'
<question>
EOF`;

function stop(reason) {
  console.error(reason);
  process.exit(2);
}

let options, positionals;
try {
  ({ values: options, positionals } = parseArgs({ allowPositionals: true, options: {
    notes: { type: 'boolean' }, hold: { type: 'boolean' }, answer: { type: 'string' },
  } }));
} catch {
  stop(USAGE);
}
const [taskArg, subject, sender, sentBack] = positionals;
const input = options.notes || options.hold ? readFileSync(0, 'utf8').trim() : '';
if (!taskArg || positionals.length > 4 || (options.hold && (!input || positionals.length > 1 || options.notes || options.answer !== undefined))) stop(USAGE);

let notes;
try {
  notes = readNotes(options.hold ? '' : input);
} catch (e) {
  stop(`stage: ${e.message}`);
}
// Keep existing callers working. The advertised form keeps free text out of shell arguments.
const message = subject ?? notes.commit;
const reviews = sender === undefined ? notes.reviews : [{ by: sender, reason: sentBack }];
const answer = options.answer ?? notes.answer;
if ((!options.hold && !message?.trim()) || (subject && notes.commit) || (sender && notes.reviews.length)
  || reviews.some(({ by, reason }) => !['main', 'user'].includes(by) || !reason?.trim())
  || (options.answer !== undefined && notes.answer) || (answer !== undefined && !answer.trim())) stop(USAGE);

// One name per task, so that the rounds of a stage are counted together however it was passed.
const task = relative('.', taskArg);
if (task.startsWith('../')) stop('stage: task must be inside the project');
const planFile = join(dirname(task), 'PLAN.md');
const progressFile = join(dirname(task), 'PROGRESS.md');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: 'pipe' }).trim();
const read = file => (existsSync(file) ? readFileSync(file, 'utf8') : null);

let committed;
try {
  committed = git('show', `HEAD:./${progressFile}`).replaceAll('\r\n', '\n');
} catch {
  stop(`stage: ${progressFile} is not committed. Commit the plan before closing a stage.`);
}
const current = read(progressFile)?.replaceAll('\r\n', '\n');
// Only a pending question may differ from the last commit, because the record is written from there.
if (current === undefined || withoutQuestion(current) !== withoutQuestion(committed)) {
  stop(`stage: ${progressFile} differs from HEAD. Check for an interrupted close before retrying. If edited by hand, pass the edit as notes or commit it on its own.`);
}

const head = git('rev-parse', 'HEAD');
const last = git('log', '-1', '--format=%H', '--', progressFile);
const unchecked = git('log', '--format=  %h %s', `${last}..HEAD`);
let record, close;
try {
  const stages = readStages(read(planFile) ?? '');
  const stage = findStage(stages, task);
  if (/^## Pending question$/m.test(current) &&
      current.match(/^## Pending question\n+Stage (\d+),/m)?.[1] !== stage.number)
    stop('stage: settle the pending question on its own task first');
  const progress = readProgress(committed, stages, stage);
  for (const base of progress.bases.values()) {
    try {
      git('merge-base', '--is-ancestor', base, head);
    } catch {
      stop(`stage: PROGRESS.md base ${base} is not an unambiguous ancestor of HEAD`);
    }
  }
  close = String(progress.fixes);
  if (options.hold) {
    writeFileSync(progressFile, withQuestion(committed, stage, input));
    console.log(`stage: question recorded in ${progressFile}, nothing committed`);
    process.exit(0);
  }
  record = closeStage({
    progress, stages, stage, message, notes, base: git('rev-parse', '--short=7', last),
  });
} catch (e) {
  stop(`stage: ${e.message}`);
}

function log(entry) {
  const version = readFileSync(new URL('../SKILL.md', import.meta.url), 'utf8').match(/^\s*version:\s*"?([^"\n]+)"?/m)?.[1] ?? null;
  // The gate has already written to this log, so .harness/ and its .gitignore exist.
  appendFileSync(LOG, JSON.stringify({ ts: new Date().toISOString(), version, task, ...entry }) + '\n');
}

// A successful scope check can still be followed by a failed commit. Only the
// committed entries for this task advance its close number, including after a retry.
function failedRounds() {
  let failed = 0;
  for (const [i, raw] of (read(LOG) ?? '').split('\n').entries()) {
    if (!raw.trim()) continue;
    let line;
    try {
      line = JSON.parse(raw);
    } catch {
      stop(`stage: repair ${LOG} line ${i + 1} before closing the stage`);
    }
    if (line.task !== task || line.close === null) continue;
    if (line.close !== undefined && line.close !== close) continue;
    // The user can reject a closed stage and have it built again, with the same close number.
    if (line.script === 'stage') failed = 0;
    // Older logs do not distinguish standalone checks or failed commits.
    else if (line.script === 'answer' || (line.close === undefined && line.script === 'check-scope' && line.result === 'pass')) failed = 0;
    else if (line.result === 'fail' && (line.step || line.outOfScope?.length)) failed++;
  }
  return failed;
}

function stopAfterTwoRounds() {
  if (failedRounds() < 2) return;
  console.log('stage: two failed rounds. Ask the user what to do, then include an "answer: ..." line in --notes (or use --answer).');
  process.exit(1);
}

if (answer && failedRounds() >= 2) log({ script: 'answer', close, by: 'user', reason: answer.trim() });
stopAfterTwoRounds();

function script(name, args, env = process.env) {
  return spawnSync(process.execPath, [fileURLToPath(new URL(name, import.meta.url)), task, ...args],
    { stdio: 'inherit', env: { ...env, DELEGATE_CLOSE: close } }).status;
}

// The gate compares with HEAD, so it cannot see an intervening commit.
const affected = !unchecked && !record.review;
if (script('gate.mjs', affected ? ['--affected'] : []) !== 0) {
  stopAfterTwoRounds();
  process.exit(1);
}

// Check and commit the same snapshot. Neither a hook rejection nor a killed
// process can stage a false close in the user's index or write it to disk.
function commitStage() {
  const dir = mkdtempSync(join(tmpdir(), 'delegate-index-'));
  const env = { ...process.env, GIT_INDEX_FILE: join(dir, 'index') };
  const prepare = (...args) => execFileSync('git', args, { env, stdio: 'inherit' });
  try {
    prepare('read-tree', head);
    prepare('add', '-A', '--', '.');
    if (script('check-scope.mjs', [], env) !== 0) return false;
    if (git('rev-parse', 'HEAD') !== head || read(progressFile)?.replaceAll('\r\n', '\n') !== current)
      throw new Error('HEAD or progress changed during the checks');
    const blob = execFileSync('git', ['hash-object', '-w', '--stdin'], { input: record.text, encoding: 'utf8' }).trim();
    // update-index --cacheinfo always takes a path from the repository root.
    const prefix = execFileSync('git', ['rev-parse', '--show-prefix'], { encoding: 'utf8' }).trimEnd();
    prepare('update-index', '--add', '--cacheinfo', '100644', blob, prefix + progressFile);
    prepare('commit', '-q', '-m', [message, notes.trailers.join('\n')].filter(Boolean).join('\n\n'));
    return true;
  } catch (e) {
    console.error(`stage: commit failed: ${e.message}`);
    return false;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (!commitStage()) {
  if (git('rev-parse', 'HEAD') !== head)
    stop('stage: HEAD changed during the close. Inspect it before retrying.');
  stopAfterTwoRounds();
  process.exit(1);
}

const commit = git('rev-parse', '--short', 'HEAD');
console.log(`stage: committed ${commit}`);
try {
  // Update only the committed paths, preserving unrelated staged work.
  const paths = execFileSync('git', ['diff', '--relative', '--no-renames', '--name-only', '-z', head, 'HEAD', '--', '.']);
  execFileSync('git', ['--literal-pathspecs', 'restore', '--staged', '--pathspec-from-file=-', '--pathspec-file-nul'], { input: paths });
  if (read(progressFile)?.replaceAll('\r\n', '\n') !== current || withoutQuestion(git('show', `HEAD:./${progressFile}`)) !== record.text)
    throw new Error(`check ${progressFile} before continuing`);
  git('restore', '--worktree', '--', progressFile);
  log({ script: 'stage', result: 'pass', close });
  for (const { by, reason } of reviews) log({ script: 'review', by, reason: reason.trim() });
} catch (e) {
  console.error(`stage: WARNING, already committed. Do not retry. ${e.message}`);
}
if (unchecked) {
  console.log(`stage: WARNING, the scope check did not see these commits, made since the last stage (${last.slice(0, 7)}):\n${unchecked}`);
}
const dirty = git('status', '--porcelain');
if (dirty) console.log(`stage: WARNING, uncommitted changes remain:\n${dirty}`);
console.log(`next: ${record.next.replace('..HEAD`', `..${commit}\``)}`);
