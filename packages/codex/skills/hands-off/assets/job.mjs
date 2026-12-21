#!/usr/bin/env node
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { lock, recover } from './recovery.mjs';

const [action, id, arg] = process.argv.slice(2);
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trimEnd();
const head = cwd => git(cwd, 'rev-parse', 'HEAD');
const common = cwd => realpathSync(git(cwd, 'rev-parse', '--path-format=absolute', '--git-common-dir'));
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const input = () => read(0);
const requireThat = (ok, message) => { if (!ok) throw Error(message); };
const slug = s => typeof s === 'string' && /^[a-z0-9][a-z0-9-]{0,62}$/.test(s);
const text = s => typeof s === 'string' && s.trim();
const cleanTree = cwd => requireThat(!git(cwd, 'status', '--porcelain'), 'Reconcile uncommitted changes in ' + cwd);
const conflict = (a, b) => a.files.some(p => b.files.includes(p)) || a.resources.some(r => b.resources.includes(r));

function tasks(list, prior = []) {
  requireThat(Array.isArray(list) && list.length, 'Expected tasks');
  const ids = new Set(prior.map(t => t.id));
  const result = list.map(({ id, files, brief, after = [], resources = [] }) => {
    requireThat(slug(id) && !ids.has(id) && text(brief), 'Invalid or duplicate task');
    ids.add(id);
    requireThat(Array.isArray(files) && files.length && files.every(p => text(p) && !/[`\r\n]/.test(p)
      && !p.split('/').some(s => !s || ['.', '..', '.git'].includes(s))), 'Invalid file list');
    requireThat([after, resources].every(a => Array.isArray(a) && a.every(text)), 'Invalid dependencies or resources');
    return { id, files, brief, after, resources, state: 'pending' };
  });
  const ready = new Set(prior.map(t => t.id));
  while (ready.size < ids.size) {
    const next = result.find(t => !ready.has(t.id) && t.after.every(dep => ready.has(dep)));
    requireThat(next, 'Unknown or cyclic dependency');
    ready.add(next.id);
  }
  return result;
}

async function run(repo, dir) {
  const file = join(dir, 'job.json');
  const harness = join(dir, 'harness.json');
  let job;
  function save() {
    for (const task of job.tasks.filter(t => t.state === 'running')) {
      task.file = join(dir, task.id + '.task.md');
      const body = ['# ' + task.id, 'Working directory: ' + task.path, 'Base: ' + task.base,
        task.brief, '## Files\n' + task.files.map(p => '- `' + p + '`').join('\n')].join('\n\n') + '\n';
      if (!existsSync(task.file) || readFileSync(task.file, 'utf8') !== body)
        writeFileSync(task.file, body, { mode: 0o600 });
    }
    writeFileSync(file + '.tmp', JSON.stringify(job, null, 2) + '\n', { mode: 0o600 });
    renameSync(file + '.tmp', file);
  }
  function identity({ path, branch }) {
    requireThat(realpathSync(path) === path && common(path) === repo && git(path, 'rev-parse', '--show-toplevel') === path
      && git(path, 'branch', '--show-current') === branch, 'Worktree identity or branch changed at ' + path);
  }
  function clean() {
    identity(job);
    requireThat(head(job.path) === job.head, 'Integration HEAD changed');
    cleanTree(job.path);
  }
  const asset = name => join(import.meta.dirname, name + '.mjs');
  function gate() {
    const result = spawnSync(process.execPath, [asset('gate'), '--harness', harness],
      { cwd: job.path, stdio: ['ignore', 2, 2] });
    requireThat(result.status === 0, 'Gate FAIL');
  }
  if (action === 'start') {
    requireThat(!existsSync(file), 'Job exists, resume with status');
    const original = realpathSync(git('.', 'rev-parse', '--show-toplevel'));
    const base = git(original, 'rev-parse', '--verify', '--end-of-options', (arg || 'HEAD') + '^{commit}');
    // Git cannot create a child ref when the prefix is itself a branch.
    const taken = git(original, 'branch', '--list', 'hands-off');
    const branch = (taken ? 'hands-off-jobs/' : 'hands-off/') + id;
    const path = join(dirname(original), basename(original) + '-hands-off-' + id);
    requireThat(!existsSync(path), 'Job path exists');
    git(original, 'worktree', 'add', '-q', '-b', branch, path, base);
    job = { version: 1, repo, id, original, path, branch, base, head: base, status: 'setup',
      revision: 0, tasks: [], decisions: [], failures: [], remaining: 3 };
    save();
    return job;
  }

  job = read(file);
  requireThat(job.version === 1 && job.id === id && job.repo === repo, 'Unknown job identity or version');
  identity(job);
  function finish(task, sha) {
    if (task.path === job.path) {
      job.head = task.integrated = sha;
      task.state = 'integrated';
    } else {
      task.checked = sha;
      task.state = 'checked';
    }
    save();
  }
  // Git can advance before the coordinator writes progress. A matching parent and
  // tree identify the checked snapshot even if the previous session disappeared.
  for (const task of job.tasks) {
    if (!task.path || task.state === 'integrated') continue;
    identity(task);
    const current = head(task.path);
    if (current === (task.state === 'checked' ? task.checked : task.base)) continue;
    const recovered = recover(task, join(dir, task.id + '.intent'));
    cleanTree(task.path);
    finish(task, recovered);
  }
  requireThat(head(job.path) === job.head, 'Unexpected integration HEAD');
  if (job.status === 'verified') clean();
  if (action === 'status') return job;
  if (action === 'cleanup') {
    for (const task of job.tasks) {
      const source = task.source;
      if (!source || task.state !== 'integrated' || source.removed) continue;
      identity(source);
      if (head(source.path) !== task.checked || git(source.path, 'status', '--porcelain', '--ignored')) continue;
      git(job.path, 'worktree', 'remove', source.path);
      source.removed = true;
      save();
    }
    return job;
  }
  requireThat(job.status !== 'exhausted', 'Correction budget exhausted');
  if (action === 'baseline') {
    requireThat(!job.tasks.length, 'Baseline already established');
    clean();
    const project = join(job.path, 'harness.json');
    const config = existsSync(project) ? read(project) : existsSync(harness) ? read(harness) : input();
    requireThat(Array.isArray(config.gate) && config.gate.length && config.gate.every(s => text(s?.run)), 'Invalid or empty gate');
    writeFileSync(harness, JSON.stringify(config), { mode: 0o600 });
    try { gate(); clean(); job.baseline = 'pass'; }
    catch (e) { job.baseline = 'fail'; save(); throw e; }
  } else if (action === 'plan') {
    requireThat(job.baseline && !job.tasks.length, 'Run baseline first or resume the existing plan');
    const { request, spec, tasks: list } = input();
    requireThat(text(request) && text(spec), 'Request and spec required');
    Object.assign(job, { request, spec, tasks: tasks(list), status: 'active', revision: 1 });
  } else if (action === 'review' || action === 'verdict') {
    const { review } = await import('./review.mjs');
    return review({ action, job, input: action === 'verdict' ? input() : {}, clean, save, gate });
  } else if (action === 'correct') {
    requireThat(job.tasks.length && job.tasks.every(t => t.state === 'integrated'), 'Finish current tasks first');
    const correction = input();
    job.tasks.push(...tasks(correction.tasks, job.tasks));
    if (text(correction.spec)) job.spec = correction.spec;
    job.revision++;
    job.status = 'active';
    delete job.review;
  } else {
    requireThat(job.status === 'active', 'No active plan');
    const task = job.tasks.find(t => t.id === arg);
    if (action === 'dispatch') {
      const owner = job.tasks.find(t => t.path === job.path && t.state !== 'integrated');
      if (!owner) clean();
      job.limit = arg === 'serial' ? 1 : 2;
      const ready = job.tasks.filter(t => t.state === 'pending' && t.after.every(dep =>
        job.tasks.some(d => d.id === dep && d.state === 'integrated')));
      const running = job.tasks.filter(t => t.state === 'running');
      const separate = owner || (job.limit > 1 && (ready.length > 1 || job.tasks.some(t => t.path && t.state !== 'integrated')));
      let started = 0;
      for (const next of ready) {
        if (running.length >= job.limit) break;
        if (running.some(t => conflict(t, next))) continue;
        if (!next.path) {
          let { path, branch } = job;
          if (separate) {
            path += '-task-' + next.id;
            branch = 'hands-off-task/' + id + '/' + next.id;
            requireThat(!existsSync(path), 'Task path exists');
            git(job.path, 'worktree', 'add', '-q', '-b', branch, path, job.head);
          }
          Object.assign(next, { base: job.head, branch, path });
        }
        next.state = 'running';
        running.push(next);
        started++;
        save();
      }
      requireThat(started, 'No ready task');
    } else if (action === 'revise') {
      requireThat(['pending', 'running'].includes(task?.state), 'Expected a pending or running task');
      const { brief, files = task.files } = input();
      const [updated] = tasks([{ id: task.id, files, brief, resources: task.resources }]);
      if (task.state === 'running') {
        requireThat(!job.tasks.some(t => t !== task && t.state === 'running' && conflict(t, updated)),
          'Scope conflicts with another running task');
      }
      Object.assign(task, { brief, files });
      job.revision++;
    } else if (action === 'hold') {
      const { question } = input();
      requireThat(['running', 'pending'].includes(task?.state) && text(question), 'Expected task and question');
      task.question = question;
      task.state = 'held';
    } else if (action === 'answer') {
      const { answer, brief, spec } = input();
      requireThat(task?.state === 'held' && text(answer) && text(brief), 'Expected held task, answer and updated brief');
      job.decisions.push({ task: arg, question: task.question, answer });
      task.brief = brief;
      delete task.question;
      if (text(spec)) job.spec = spec;
      const running = job.tasks.filter(t => t.state === 'running');
      task.state = task.path && running.length < job.limit && !running.some(t => conflict(t, task)) ? 'running' : 'pending';
      job.revision++;
    } else if (action === 'close' || action === 'integrate') {
      if (action === 'integrate') {
        requireThat(task?.state === 'checked' && !job.tasks.some(t => t.path === job.path && t.state !== 'integrated'),
          'Expected a checked task and an idle integration worktree');
        clean();
        cleanTree(task.path);
        const patch = execFileSync('git', ['diff', '--binary', '--no-renames', task.base, task.checked],
          { cwd: task.path, maxBuffer: 64 * 1024 * 1024 });
        // Record ownership before applying. A failed apply is atomic and leaves
        // a running task for the implementer to reconcile against the latest base.
        task.source = { branch: task.branch, path: task.path, base: task.base };
        Object.assign(task, { base: job.head, branch: job.branch, path: job.path, state: 'running' });
        save();
        execFileSync('git', ['apply', '--whitespace=nowarn'], { cwd: job.path, input: patch });
      }
      requireThat(task?.state === 'running', 'Task held or not running');
      const scope = join(dir, task.id + '.md');
      writeFileSync(scope, '## Files\n' + task.files.map(p => '- `' + p + '`').join('\n') + '\n');
      const commit = spawnSync(process.execPath, [asset('commit'), task.base, scope, harness, join(dir, task.id + '.intent'), id, arg],
        { cwd: task.path, stdio: ['ignore', 2, 2] });
      if (commit.status !== 0) {
        if (head(task.path) === task.base) {
          job.failures.push({ task: arg, base: task.base, action });
          if (--job.remaining === 0) job.status = 'exhausted';
          save();
        }
        throw Error('Close failed. Inspect status and the check output.');
      }
      cleanTree(task.path);
      finish(task, head(task.path));
    } else throw Error('Unknown action');
  }
  save();
  return job;
}

try {
  const repo = common('.');
  if (action === 'list') {
    const root = join(repo, 'hands-off');
    const jobs = [];
    for (const entry of existsSync(root) ? readdirSync(root, { withFileTypes: true }) : []) {
      const file = join(root, entry.name, 'job.json');
      if (!entry.isDirectory() || !slug(entry.name) || !existsSync(file)) continue;
      const { id, path, branch, status } = read(file);
      jobs.push({ id, path, branch, status });
    }
    console.log(JSON.stringify(jobs));
    process.exit(0);
  }
  requireThat(slug(id), 'Expected action and lowercase job ID');
  const dir = join(repo, 'hands-off', id);
  if (action === 'start') mkdirSync(dir, { recursive: true, mode: 0o700 });
  const release = lock(dir);
  try { console.log(JSON.stringify(await run(repo, dir))); }
  finally { release(); }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
