#!/usr/bin/env node
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { checkedCommit } from './checked.mjs';
import { gate, quiet } from './gate.mjs';
import { committed, quotes } from './quotes.mjs';
import { lock, recover } from './recovery.mjs';
import { checkVerdict, discard, review } from './review.mjs';

const [action, id, arg] = process.argv.slice(2);
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trimEnd();
const head = cwd => git(cwd, 'rev-parse', 'HEAD');
const common = cwd => realpathSync(git(cwd, 'rev-parse', '--path-format=absolute', '--git-common-dir'));
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const requireThat = (ok, message) => { if (!ok) throw Error(message); };
function known(object, ...keys) {
  const extra = Object.keys(object).filter(key => !keys.includes(key));
  requireThat(!extra.length, 'Unknown keys: ' + extra.join(', '));
  return object;
}
const input = (...keys) => known(read(0), ...keys);
const slug = s => typeof s === 'string' && /^[a-z0-9][a-z0-9-]{0,62}$/.test(s);
const text = s => typeof s === 'string' && s.trim();
// A user may have configured Git to leave untracked files out of the status.
const cleanTree = cwd => requireThat(!git(cwd, 'status', '--porcelain', '--untracked-files=normal'), 'Reconcile uncommitted changes in ' + cwd);

// The verdict needs evidence for each line, so a line has to be one criterion.
function criteria(spec) {
  const lines = spec.split('\n').map(line => line.trim()).filter(Boolean);
  const heading = lines.find(line => /^#+\s/.test(line));
  requireThat(!heading, 'Each line of the spec is a criterion, remove the heading: ' + heading);
  const repeated = lines.find((line, i) => lines.indexOf(line) !== i);
  requireThat(!repeated, 'Repeated criterion: ' + repeated);
  return spec;
}

function tasks(list, prior = []) {
  requireThat(Array.isArray(list) && list.length, 'Expected tasks');
  const ids = new Set(prior.map(t => t.id));
  const result = list.map(task => {
    const { id, files, brief, after = [] } = known(task, 'id', 'files', 'brief', 'after');
    requireThat(slug(id) && !ids.has(id) && text(brief), 'Invalid or duplicate task');
    ids.add(id);
    requireThat(Array.isArray(files) && files.length && files.every(p => text(p) && !/[`\r\n]/.test(p)
      && !p.split('/').some(s => !s || ['.', '..', '.git'].includes(s))), 'Invalid file list');
    requireThat(Array.isArray(after) && after.every(text), 'Invalid dependencies');
    return { id, files, brief, after, state: 'pending' };
  });
  const ready = new Set(prior.map(t => t.id));
  while (ready.size < ids.size) {
    const next = result.find(t => !ready.has(t.id) && t.after.every(dep => ready.has(dep)));
    requireThat(next, 'Unknown or cyclic dependency');
    ready.add(next.id);
  }
  return result;
}

function jobs(repo) {
  const root = join(repo, 'hands-off');
  return (existsSync(root) ? readdirSync(root, { withFileTypes: true }) : [])
    .filter(entry => entry.isDirectory() && slug(entry.name) && existsSync(join(root, entry.name, 'job.json')))
    .map(entry => read(join(root, entry.name, 'job.json')));
}

// The coordinator reads every answer, so a state change leaves the texts it just sent to `status`.
function summary({ id, path, branch, base, head, status, revision, remaining, baseline, adopted, tasks }) {
  return { id, path, branch, base, head, status, revision, remaining, baseline, adopted, tasks: tasks.map(
    ({ id, state, file, question }) => ({ id, state, question, ...(state === 'running' && { file }) })) };
}

function run(repo, dir) {
  const file = join(dir, 'job.json');
  const harness = join(dir, 'harness.json');
  let job;
  // Agents of several jobs share the temporary folder, and each tends to pick the same names in it.
  function scratch() {
    if (!job.scratch || !existsSync(job.scratch)) job.scratch = mkdtempSync(join(tmpdir(), 'hands-off-'));
    return job.scratch;
  }
  function dropScratch() {
    if (job.scratch) rmSync(job.scratch, { recursive: true, force: true });
    delete job.scratch;
  }
  function save() {
    const task = job.tasks.find(t => t.state === 'running');
    if (task) {
      task.file = join(dir, task.id + '.task.md');
      const body = ['# ' + task.id, 'Working directory: ' + job.path, 'Scratch directory: ' + scratch(), 'Base: ' + task.base,
        task.brief, '## Files\n' + task.files.map(p => '- `' + p + '`').join('\n')].join('\n\n') + '\n';
      if (!existsSync(task.file) || readFileSync(task.file, 'utf8') !== body)
        writeFileSync(task.file, body, { mode: 0o600 });
    }
    writeFileSync(file + '.tmp', JSON.stringify(job, null, 2) + '\n', { mode: 0o600 });
    renameSync(file + '.tmp', file);
  }
  function identity() {
    const { path, branch } = job;
    requireThat(common(path) === repo && git(path, 'rev-parse', '--show-toplevel') === path
      && git(path, 'branch', '--show-current') === branch, 'Worktree identity or branch changed at ' + path);
  }
  function clean() {
    identity();
    requireThat(head(job.path) === job.head, 'Job HEAD changed');
    cleanTree(job.path);
  }
  function decisions(list = [], requests) {
    requireThat(Array.isArray(list), 'Expected decisions');
    return list.map(decision => {
      const { question, answer, source, quote } = known(decision, 'question', 'answer', 'source', 'quote');
      requireThat([question, answer, source].every(text), 'A decision needs a question, an answer and its source');
      if (source === 'user') {
        requireThat(requests.some(words => quotes(words, quote)),
          `No request of the user contains the quote for "${question}". Copy their exact words, add the message that holds them to the request, or ask the user`);
        return { question, answer, source, quote };
      }
      const file = committed(job.path, 'HEAD', source);
      requireThat(file !== null, 'The source of a decision is user or a committed project file: ' + source);
      requireThat(quotes(file, quote),
        `${source} does not contain the quote for "${question}". Copy its exact words, or ask the user if it does not settle this`);
      return { question, answer, source, quote };
    });
  }
  function setup(cwd) {
    if (!job.setup) return;
    requireThat(quiet(job.setup, cwd, dir) === 0, 'Setup failed: ' + job.setup);
  }
  if (action === 'start') {
    if (existsSync(file)) {
      job = read(file);
      requireThat(job.status === 'starting', 'Job exists, resume with status');
    } else {
      const here = realpathSync(git('.', 'rev-parse', '--show-toplevel'));
      // Another job's checkout holds its unintegrated work, so begin at the project it came from.
      const original = jobs(repo).find(other => [other.path, other.path + '.review'].includes(here))?.original ?? here;
      const base = git(original, 'rev-parse', '--verify', '--end-of-options', (arg || 'HEAD') + '^{commit}');
      // Git cannot create a child ref when the prefix is itself a branch.
      const taken = git(original, 'branch', '--list', 'hands-off');
      const branch = (taken ? 'hands-off-jobs/' : 'hands-off/') + id;
      const path = join(dirname(original), basename(original) + '-hands-off-' + id);
      requireThat(!existsSync(path), 'Job path exists');
      requireThat(!git(original, 'branch', '--list', branch), 'Branch exists: ' + branch);
      job = { version: 1, repo, id, original, path, branch, base, head: base, status: 'starting',
        revision: 0, tasks: [], decisions: [], failures: [], remaining: 3 };
      // Saved first, so a repeated start can tell its own branch and worktree from the user's.
      save();
    }
    const { original, path, branch, base } = job;
    if (!existsSync(path)) {
      const created = git(original, 'branch', '--list', branch);
      git(original, 'worktree', 'add', '-q', ...(created ? [path, branch] : ['-b', branch, path, base]));
    }
    clean();
    job.status = 'setup';
    save();
    return summary(job);
  }

  job = read(file);
  requireThat(job.version === 1 && job.id === id && job.repo === repo, 'Unknown job identity or version');
  if (action === 'abandon') {
    const { path, branch } = job;
    if (existsSync(path)) {
      identity();
      cleanTree(path);
    }
    discard(job);
    // Without force Git also refuses to remove a folder with changes.
    if (git(repo, 'worktree', 'list', '--porcelain').split('\n').includes('worktree ' + path)) git(repo, 'worktree', 'remove', path);
    const own = 'refs/heads/' + branch;
    const refs = (...args) => git(repo, 'for-each-ref', ...args).split('\n').filter(Boolean);
    const [tip] = refs('--format=%(objectname)', own);
    const kept = tip && refs('--format=%(refname)', '--contains', tip, 'refs/heads', 'refs/remotes', 'refs/tags').every(ref => ref === own);
    if (tip && !kept) git(repo, 'branch', '-qD', branch);
    dropScratch();
    rmSync(path + '.verdict.json', { force: true });
    rmSync(dir, { recursive: true });
    return { id, status: 'abandoned', ...(kept && { kept: branch }) };
  }
  requireThat(job.status !== 'starting', 'Interrupted while starting, repeat start');
  identity();
  function finish(task) {
    cleanTree(job.path);
    job.head = task.integrated = head(job.path);
    task.state = 'integrated';
    dropScratch();
  }
  // A started task keeps the job worktree until it is integrated, even while held.
  const started = () => job.tasks.find(t => t.base && t.state !== 'integrated');
  // Git can advance before the coordinator writes progress. A matching parent and
  // tree identify the checked snapshot even if the previous session disappeared.
  const current = head(job.path);
  if (current !== job.head) {
    const task = started();
    if (task?.state === 'running' && recover(job, join(dir, task.id + '.intent'))) finish(task);
    else {
      const descends = spawnSync('git', ['merge-base', '--is-ancestor', job.head, current], { cwd: job.path }).status === 0;
      requireThat(!task && descends, `Unexpected job HEAD${task ? `, task ${task.id} is ${task.state}` : ''}. `
        + `To return to the recorded commit and keep the changes, run git -C "${job.path}" reset --soft ${job.head}`);
      // Nobody can tell who made these commits, so they join the job without its verdict.
      (job.adopted ??= []).push({ from: job.head, to: current });
      job.head = current;
      job.revision++;
      delete job.review;
      if (!job.tasks.length) delete job.baseline;
      else if (job.status !== 'exhausted') job.status = 'active';
      save();
    }
  }
  if (job.status === 'verified') clean();
  if (action === 'status') return job;
  if (action === 'continue') {
    requireThat(job.status === 'exhausted', 'The job is not exhausted');
    const { request } = input('request');
    requireThat(text(request), 'Expected the words of the user');
    job.requests.push(request);
    Object.assign(job, { status: 'active', remaining: 3 });
    save();
    return summary(job);
  }
  requireThat(job.status !== 'exhausted', 'Correction attempts exhausted. Ask the user, then continue with their reply');
  if (action === 'baseline') {
    requireThat(!job.tasks.length, 'Baseline already established');
    const project = join(job.path, 'harness.json');
    // Without a project gate, a new private one replaces the last and an empty input repeats it.
    const sent = existsSync(project) ? '' : readFileSync(0, 'utf8').trim();
    requireThat(sent || existsSync(project) || existsSync(harness), 'No harness.json, send a gate');
    const config = sent ? JSON.parse(sent) : read(existsSync(project) ? project : harness);
    delete job.baseline;
    if (arg) job.setup = arg;
    save();
    writeFileSync(harness, JSON.stringify(config), { mode: 0o600 });
    try { setup(job.path); gate(harness, job.path); clean(); job.baseline = 'pass'; }
    catch (e) { job.baseline = 'fail'; save(); throw e; }
  } else if (action === 'plan') {
    requireThat(!job.tasks.length, 'Plan exists, resume it');
    requireThat(job.baseline === 'pass', 'Planning needs a passing baseline');
    const { request, spec, ...rest } = input('request', 'spec', 'tasks', 'decisions');
    requireThat(text(request) && text(spec), 'Request and spec required');
    Object.assign(job, { requests: [request], spec: criteria(spec), tasks: tasks(rest.tasks), decisions: decisions(rest.decisions, [request]),
      status: 'active', revision: 1 });
  } else if (action === 'review' || action === 'verdict') {
    if (action === 'review' && arg) job.setup = arg;
    const result = review({ action, job, input: arg === 'coordinator' && action === 'verdict' ? read(0) : null, author: arg, clean, save, setup, gate: cwd => gate(harness, cwd) });
    if (action === 'verdict') {
      dropScratch();
      save();
      return { ...summary(job), review: result };
    }
    // The verifier opens the file itself, so nobody retypes the packet.
    const packet = join(dir, 'review.json');
    writeFileSync(packet, JSON.stringify({ ...result, scratch: scratch(), gate: read(harness).gate,
      check: `cd "${result.path}" && node "${import.meta.filename}" check ${id}` }, null, 2) + '\n', { mode: 0o600 });
    save();
    return { packet };
  } else if (action === 'correct') {
    requireThat(job.tasks.length && job.tasks.every(t => t.state === 'integrated'), 'Finish current tasks first');
    const { request, spec, ...rest } = input('request', 'spec', 'tasks', 'decisions');
    const respecified = text(spec) && spec !== job.spec;
    requireThat(rest.tasks?.length || respecified || rest.decisions?.length, 'Expected tasks, a changed spec or decisions');
    if (rest.tasks?.length) job.tasks.push(...tasks(rest.tasks, job.tasks));
    if (respecified) job.spec = criteria(spec);
    if (text(request)) job.requests.push(request);
    job.decisions.push(...decisions(rest.decisions, job.requests));
    job.revision++;
    job.status = 'active';
    delete job.review;
  } else {
    requireThat(job.status === 'active', 'No active plan');
    const task = job.tasks.find(t => t.id === arg);
    if (action === 'dispatch') {
      const active = started();
      requireThat(!active, active?.state === 'held' ? `Task ${active.id} waits for an answer`
        : `Task ${active?.id} is already running, its worker needs ${active?.file}`);
      clean();
      const next = job.tasks.find(t => t.state === 'pending' && t.after.every(dep =>
        job.tasks.some(d => d.id === dep && d.state === 'integrated')));
      requireThat(next, 'No ready task');
      Object.assign(next, { base: job.head, state: 'running' });
    } else if (action === 'revise') {
      requireThat(['pending', 'running'].includes(task?.state), 'Expected a pending or running task');
      const { brief, files = task.files } = input('brief', 'files');
      tasks([{ id: task.id, files, brief }]);
      Object.assign(task, { brief, files });
      job.revision++;
    } else if (action === 'hold') {
      const { question } = input('question');
      requireThat(['running', 'pending'].includes(task?.state) && text(question), 'Expected task and question');
      task.question = question;
      task.state = 'held';
    } else if (action === 'answer') {
      const { answer, brief, spec, files = task?.files } = input('answer', 'brief', 'spec', 'files');
      requireThat(task?.state === 'held' && text(answer) && text(brief), 'Expected held task, answer and updated brief');
      tasks([{ id: task.id, files, brief }]);
      job.decisions.push({ task: arg, question: task.question, answer, source: 'user' });
      Object.assign(task, { brief, files });
      delete task.question;
      if (text(spec)) job.spec = criteria(spec);
      task.state = task.base ? 'running' : 'pending';
      job.revision++;
    } else if (action === 'close') {
      requireThat(task?.state === 'running', 'Task held or not running');
      const scope = join(dir, task.id + '.md');
      writeFileSync(scope, '## Files\n' + task.files.map(p => '- `' + p + '`').join('\n') + '\n');
      const intent = join(dir, task.id + '.intent');
      process.chdir(job.path);
      try {
        checkedCommit({ head: task.base, task: scope, harness, dir, message: `Complete ${task.id} for ${id}`,
          beforeCommit(tree) {
            writeFileSync(intent, JSON.stringify({ tree }));
          } });
      } catch (error) {
        if (error.defect) {
          job.failures.push({ task: arg, base: task.base, action, evidence: error.message });
          if (--job.remaining === 0) job.status = 'exhausted';
          save();
        }
        throw error;
      }
      finish(task);
    } else throw Error('Unknown action');
  }
  save();
  return summary(job);
}

try {
  const repo = common('.');
  if (action === 'list') {
    console.log(JSON.stringify(jobs(repo).map(({ id, path, branch, status, tasks }) => ({ id, path, branch, status,
      held: tasks.filter(t => t.state === 'held').map(t => t.id) }))));
    process.exit(0);
  }
  requireThat(slug(id), 'Expected action and lowercase job ID');
  const dir = join(repo, 'hands-off', id);
  if (action === 'start') mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (action === 'check') {
    console.log(JSON.stringify(checkVerdict(read(join(dir, 'job.json')))));
    process.exit(0);
  }
  const release = lock(dir);
  try { console.log(JSON.stringify(run(repo, dir))); }
  finally { release(); }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
