#!/usr/bin/env node
// Closes a stage in one call: runs the gate and the scope check, and only if both pass
// records the stage in PROGRESS.md and commits everything. On a failure it commits nothing
// and the scripts' output says why. Run it from the project root; USAGE has the forms.
// The gate runs only the steps whose paths changed, or all of them when the user reviews after this stage.
// <main|user> "<reason>" says the stage went back to the implementer after review, who sent it back and why.
// The gate only sees the code once the implementer has made it green, so without them a stage
// reworked after review looks the same in the log as one that went through at once.
// Exit code: 0 done, 1 not closed, 2 wrong usage or a plan or progress file it cannot use.
import { spawnSync, execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { readStages, findStage, readNotes, closeStage, withQuestion, withoutQuestion } from './progress.mjs';

const LOG = '.harness/log.jsonl';
const self = `node "${fileURLToPath(import.meta.url)}"`;
const USAGE = `usage, to close a stage: ${self} <task file> "<commit message>" [<main|user> "<reason sent back>"] [--answer "<the user's answer after two failed rounds>"] [--notes <<'EOF', with one line per note:
  decision <user|implementer>: <decision and its reason>
  behaviour <user|main>: <behaviour the implementer chose, accepted by whom and why>
  untested: <what no test covers>
EOF]
usage, to hold a stage for a question: ${self} --hold <task file> <<'EOF', with the question`;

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
const [taskArg, message, by, reason = ''] = positionals;
const input = options.notes || options.hold ? readFileSync(0, 'utf8').trim() : '';
if (!taskArg || (options.hold ? !input || message : !message)
  || (by !== undefined && (!['main', 'user'].includes(by) || !reason.trim()))
  || (options.answer !== undefined && !options.answer.trim())) stop(USAGE);

// One name per task, so that the rounds of a stage are counted together however it was passed.
const task = relative('.', taskArg);
const planFile = join(dirname(task), 'PLAN.md');
const progressFile = join(dirname(task), 'PROGRESS.md');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: 'pipe' }).trim();
const read = file => (existsSync(file) ? readFileSync(file, 'utf8') : null);

let committed;
try {
  committed = git('show', `HEAD:./${progressFile}`);
} catch {
  stop(`stage: ${progressFile} is not committed. Commit the plan before closing a stage.`);
}
const current = read(progressFile);
// Only a pending question may differ from the last commit, because the record is written from there.
if (current === null || withoutQuestion(current) !== withoutQuestion(committed)) {
  stop(`stage: ${progressFile} was edited by hand. Undo the edit and pass it as notes, or commit it on its own.`);
}

let record;
try {
  const stages = readStages(read(planFile) ?? '');
  const stage = findStage(stages, task);
  if (options.hold) {
    writeFileSync(progressFile, withQuestion(committed, stage, input));
    console.log(`stage: question recorded in ${progressFile}, nothing committed`);
    process.exit(0);
  }
  record = closeStage({
    progress: committed, stages, stage, message, notes: readNotes(input), base: git('rev-parse', '--short', 'HEAD'),
  });
} catch (e) {
  stop(`stage: ${e.message}`);
}

function log(entry) {
  const version = readFileSync(new URL('../SKILL.md', import.meta.url), 'utf8').match(/^\s*version:\s*"?([^"\n]+)"?/m)?.[1] ?? null;
  // The gate has already written to this log, so .harness/ and its .gitignore exist.
  appendFileSync(LOG, JSON.stringify({ ts: new Date().toISOString(), version, task, ...entry }) + '\n');
}

// Failed rounds since the stage last passed or the user last answered. A gate line without a
// step, or a scope line without files, is a configuration error and not a round.
function failedRounds() {
  let failed = 0;
  for (const line of (read(LOG) ?? '').split('\n').filter(Boolean).map(l => JSON.parse(l))) {
    if (line.task !== task) continue;
    if (line.script === 'answer' || (line.script === 'check-scope' && line.result === 'pass')) failed = 0;
    else if (line.result === 'fail' && (line.step || line.outOfScope?.length)) failed++;
  }
  return failed;
}

function stopAfterTwoRounds() {
  if (failedRounds() < 2) return;
  console.log('stage: two failed rounds. Ask the user what to do, then close the stage with --answer "<what the user said>".');
  process.exit(1);
}

if (options.answer && failedRounds() >= 2) log({ script: 'answer', by: 'user', reason: options.answer.trim() });
stopAfterTwoRounds();

const script = (name, ...args) =>
  spawnSync(process.execPath, [fileURLToPath(new URL(name, import.meta.url)), ...args], { stdio: 'inherit' }).status;

// Every stage changes PROGRESS.md in its commit, so the commit that last changed it is the plan
// or the stage before. A commit after that one was not seen by the scope check, which compares
// with HEAD. It may be the user's, so it is only named.
const last = git('log', '-1', '--format=%H', '--', progressFile);
const unchecked = git('log', '--format=  %h %s', `${last}..HEAD`);

// The gate compares with HEAD, so it would not see what those commits changed either.
const affected = !unchecked && !record.review;
if (script('gate.mjs', task, ...(affected ? ['--affected'] : [])) !== 0
  || script('check-scope.mjs', task) !== 0) {
  stopAfterTwoRounds();
  process.exit(1);
}

try {
  writeFileSync(progressFile, record.text);
  execFileSync('git', ['add', '-A'], { stdio: 'inherit' });
  execFileSync('git', ['commit', '-q', '-m', message], { stdio: 'inherit' });
} catch {
  writeFileSync(progressFile, current);
  console.log('stage: commit failed');
  process.exit(1);
}
if (by) log({ script: 'review', by, reason: reason.trim() });
if (unchecked) {
  console.log(`stage: WARNING, the scope check did not see these commits, made since the last stage (${last.slice(0, 7)}):\n${unchecked}`);
}
const commit = git('rev-parse', '--short', 'HEAD');
console.log(`stage: committed ${commit}, with ${progressFile} up to date and nothing left uncommitted`);
console.log(`next: ${record.next.replace('..HEAD`', `..${commit}\``)}`);
