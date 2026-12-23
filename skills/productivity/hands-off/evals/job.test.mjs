import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, symlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fixture, git, write, plan, task } from './job-fixture.mjs';

test('a job pins its own base and resumes by identity without disturbing local changes', t => {
  const { root, original, run } = fixture(t);
  const base = git(original, 'rev-parse', 'HEAD');
  write(original, 'user', 'staged');
  git(original, 'add', 'user');
  write(original, 'user', 'local');
  write(original, 'note', 'private');
  const job = run('start');
  assert.equal(job.base, base);
  assert.equal(dirname(job.path), root);
  assert.equal(git(job.path, 'branch', '--show-current'), 'hands-off/shop');
  assert.equal(readFileSync(join(job.path, 'user'), 'utf8'), 'base');
  assert.ok(!existsSync(join(job.path, 'note')));
  run('start', undefined, /exists|resume/);
  assert.equal(run('status', undefined, null, job.path).path, job.path);
  assert.equal(git(original, 'show', ':user'), 'staged');
  assert.equal(readFileSync(join(original, 'user'), 'utf8'), 'local');
  git(job.path, 'switch', '-qc', 'unrelated');
  run('status', undefined, /identity|branch/);
});

test('one task stays held until the answer, then the checked commit advances only the job', t => {
  const { original, run } = fixture(t);
  const job = run('start');
  run('baseline');
  run('plan', plan(task('one')));
  run('dispatch');
  write(job.path, 'one.txt', 'one');
  run('hold one', { question: 'May I include one?' });
  run('close one', undefined, /held/);
  assert.equal(run('status').tasks[0].question, 'May I include one?');
  run('answer one', { answer: 'Yes', brief: 'Include one' });
  run('close one');
  const done = run('status');
  assert.equal(done.tasks[0].state, 'integrated');
  assert.equal(done.head, git(job.path, 'rev-parse', 'HEAD'));
  assert.equal(git(original, 'rev-parse', 'HEAD'), job.base);
  assert.equal(git(job.path, 'diff', '--name-only', job.base), 'one.txt');
  assert.equal(git(job.path, 'status', '--porcelain'), '');
});

test('a revised task can include a discovered file and keeps its base and prerequisites', t => {
  const { run } = fixture(t);
  const job = run('start');
  run('baseline');
  run('plan', plan(task('one'), task('two', ['one'])));
  run('dispatch');
  const [one] = run('status').tasks;
  const brief = 'Add one and its regression test';
  run('revise one', { brief, files: ['../outside'] }, /file list/);
  run('revise one', { brief, files: ['one.txt', 'test.txt'] });
  const update = run('status');
  assert.equal(update.revision, 2);
  assert.equal(update.tasks[0].base, one.base);
  assert.match(readFileSync(one.file, 'utf8'), /regression test[^]*test.txt/);
  run('revise two', { brief: 'Use the new contract' });
  const revised = run('status');
  assert.deepEqual(revised.tasks[1].after, ['one']);
  write(job.path, 'one.txt', 'one');
  write(job.path, 'test.txt', 'test');
  run('close one');
  run('revise one', { brief }, /pending or running/);
});

test('replacing a project gate cannot drop the baseline checks', t => {
  const { run } = fixture(t, 'test ! -f broken');
  const job = run('start');
  run('baseline');
  run('plan', plan({ ...task('one'), files: ['broken', 'harness.json'] }));
  run('dispatch');
  write(job.path, 'harness.json', JSON.stringify({ gate: [{ run: 'node -v' }] }));
  write(job.path, 'broken', 'regression');
  run('close one', undefined, /FAIL/);
  assert.equal(git(job.path, 'rev-parse', 'HEAD'), job.base);
});

test('planning waits for a passing baseline and the private gate can be replaced until then', t => {
  const { root, run } = fixture(t, null, 'claude-code');
  run('start');
  run('baseline', undefined, /gate/i);
  for (const gate of [[], 'npm test', [{ name: 'unnamed' }], [{ run: ' ' }]]) run('baseline', { gate }, /invalid or empty gate/i);
  run('baseline', { gate: [{ name: 'broken', run: 'exit 1' }] }, /FAIL/);
  assert.equal(run('status').baseline, 'fail');
  run('plan', plan(task('one')), /baseline/i);
  run('baseline', { gate: [{ run: 'test -f ../installed' }] }, /FAIL/);
  write(root, 'installed', '');
  assert.equal(run('baseline').baseline, 'pass');
  assert.equal(run('plan', plan(task('one'))).remaining, 3);
});

test('the project gate cannot be replaced by a private one', t => {
  const { run } = fixture(t, 'exit 1');
  run('start');
  run('baseline', { gate: [{ run: 'true' }] }, /FAIL/);
  run('plan', plan(task('one')), /baseline/i);
});

test('a task whose goal is already met integrates without a commit or a charge', t => {
  const { run } = fixture(t);
  const job = run('start');
  run('baseline');
  run('plan', plan({ ...task('one'), files: ['user'] }, task('two')));
  run('dispatch');
  const { head, remaining, tasks: [one] } = run('close one');
  assert.equal(one.state, 'integrated');
  assert.equal(head, job.base);
  assert.equal(git(job.path, 'rev-parse', 'HEAD'), job.base);
  assert.equal(remaining, 3);
  assert.equal(run('dispatch').tasks[1].state, 'running');
});

test('a task without changes still has to pass the gate', t => {
  const { root, run } = fixture(t, 'test ! -f ../block');
  run('start');
  run('baseline');
  run('plan', plan(task('one')));
  run('dispatch');
  write(root, 'block', '');
  run('close one', undefined, /FAIL/);
  assert.equal(run('status').tasks[0].state, 'running');
});

test('tasks run one at a time in the job worktree and a dependent waits for its prerequisites', t => {
  const { run } = fixture(t);
  const job = run('start');
  run('baseline');
  run('plan', plan(task('three', ['one', 'two']), task('one'), task('two')));
  const states = state => state.tasks.map(t => t.state);
  assert.deepEqual(states(run('dispatch')), ['pending', 'running', 'pending']);
  run('dispatch', undefined, /one is already running.*one\.task\.md/i);
  write(job.path, 'one.txt', 'one');
  run('close one');
  assert.deepEqual(states(run('dispatch')), ['pending', 'integrated', 'running']);
  write(job.path, 'two.txt', 'two');
  run('close two');
  const last = run('dispatch');
  assert.deepEqual(states(last), ['running', 'integrated', 'integrated']);
  assert.equal(run('status').tasks[0].base, git(job.path, 'rev-parse', 'HEAD'));
  for (const id of ['one', 'two']) assert.equal(git(job.path, 'show', 'HEAD:' + id + '.txt'), id);
  assert.equal(git(job.path, 'worktree', 'list').split('\n').length, 2);
});

test('a plan with cyclic or unknown dependencies is rejected', t => {
  const { run } = fixture(t);
  run('start');
  run('baseline');
  run('plan', plan(task('a', ['b']), task('b', ['a'])), /cyclic/);
  run('plan', plan(task('a', ['absent'])), /dependency/);
});

test('a question raised while planning holds only its task and dependents', t => {
  const { run } = fixture(t);
  const job = run('start');
  run('baseline');
  run('plan', plan(task('a'), task('b', ['a']), task('c')));
  run('hold a', { question: 'Which price?' });
  assert.deepEqual(run('dispatch').tasks.map(t => t.state), ['held', 'pending', 'running']);
  assert.equal(run('answer a', { answer: '915', brief: 'Write a' }).tasks[0].state, 'pending');
  write(job.path, 'c.txt', 'c');
  run('close c');
  assert.equal(run('dispatch').tasks[0].state, 'running');
});

test('a question raised in a started task blocks other work until the answer and keeps its draft', t => {
  const { run } = fixture(t);
  const job = run('start');
  run('baseline');
  run('plan', plan(task('a'), task('b')));
  run('dispatch');
  write(job.path, 'a.txt', 'draft');
  run('hold a', { question: 'Use a?' });
  run('dispatch', undefined, /task a.*waits for an answer/i);
  assert.deepEqual(run('status').tasks.map(t => t.state), ['held', 'pending']);
  assert.equal(run('answer a', { answer: 'yes', brief: 'Add a' }).tasks[0].state, 'running');
  assert.equal(readFileSync(join(job.path, 'a.txt'), 'utf8'), 'draft');
  run('close a');
  assert.equal(run('dispatch').tasks[1].state, 'running');
});

test('a fresh client can find two jobs without exposing either request or changing the checkout', t => {
  const { run, original } = fixture(t);
  git(original, 'branch', 'hands-off');
  write(original, 'user', 'not committed');
  assert.deepEqual(run('list'), []);
  const first = run('start');
  run('baseline');
  run('plan', plan(task('one')));
  run('hold one', { question: 'Private question' });
  const second = run('start', undefined, null, original, undefined, 'other');
  const jobs = run('list', undefined, null, second.path);
  assert.deepEqual(jobs.map(j => j.id).sort(), ['other', 'shop']);
  assert.deepEqual(jobs.map(j => [j.id, j.path, j.status, j.held]).sort(),
    [['other', second.path, 'setup', []], ['shop', first.path, 'active', ['one']]]);
  assert.doesNotMatch(JSON.stringify(jobs), /Private question|Add files/);
  assert.notEqual(first.path, second.path);
  assert.equal(git(original, 'branch', '--show-current'), 'main');
  assert.equal(readFileSync(join(original, 'user'), 'utf8'), 'not committed');
});

test('a listed file that Git ignores cannot be left out of a passing commit', t => {
  const { root, original, run } = fixture(t, 'test ! -f app.js || node app.js');
  write(original, '.gitignore', '*.local.json');
  write(original, 'kept.local.json', '1');
  git(original, 'add', '-f', '.');
  git(original, 'commit', '-qm', 'ignore local files');
  const job = run('start');
  run('baseline');
  const files = ['app.js', 'price.local.json', 'kept.local.json', 'absent.local.json'];
  run('plan', plan({ ...task('one'), files }));
  run('dispatch');
  write(job.path, 'app.js', 'require("./price.local.json")');
  write(job.path, 'price.local.json', '915');
  run('close one', undefined, /price\.local\.json/);
  assert.equal(git(job.path, 'rev-parse', 'HEAD'), job.base);

  // A tracked file still counts as part of the commit when a pattern ignores it.
  write(job.path, 'kept.local.json', '915');
  write(job.path, 'app.js', 'require("./kept.local.json")');
  run('revise one', { brief: 'Use the tracked file', files: ['app.js', 'kept.local.json'] });
  run('close one');
  const clone = join(root, 'clone');
  git(original, 'clone', '-q', '-b', job.branch, original, clone);
  assert.equal(readFileSync(join(clone, 'kept.local.json'), 'utf8'), '915');
  execFileSync(process.execPath, ['app.js'], { cwd: clone });
});

test('a task can replace a folder with a file of the same name', t => {
  const { original, run } = fixture(t);
  mkdirSync(join(original, 'lib'));
  write(original, 'lib/price.js', '1016');
  git(original, 'add', '.');
  git(original, 'commit', '-qm', 'add lib');
  const job = run('start');
  run('baseline');
  run('plan', plan({ ...task('one'), files: ['lib', 'lib/price.js'] }));
  run('dispatch');
  rmSync(join(job.path, 'lib'), { recursive: true });
  write(job.path, 'lib', '915');
  run('close one');
  assert.equal(git(job.path, 'show', 'HEAD:lib'), '915');
});

function started(t, gate) {
  const p = fixture(t, gate);
  const job = p.run('start');
  p.run('baseline');
  p.run('plan', plan(task('one')));
  p.run('dispatch');
  write(job.path, 'one.txt', 'one');
  return { ...p, job };
}

test('the project’s Git hooks neither block nor alter the checked commit', t => {
  const { original, run, job } = started(t);
  for (const [hook, body] of [['pre-commit', 'echo hook > one.txt && git add one.txt'],
    ['prepare-commit-msg', 'exit 1'], ['commit-msg', 'exit 1'], ['post-commit', 'echo hook > one.txt']]) {
    write(original, '.git/hooks/' + hook, '#!/bin/sh\n' + body + '\n');
    chmodSync(join(original, '.git/hooks', hook), 0o755);
  }
  assert.equal(run('close one').tasks[0].state, 'integrated');
  assert.equal(git(job.path, 'show', 'HEAD:one.txt'), 'one');
  assert.equal(git(job.path, 'status', '--porcelain'), '');
});

test('a failed check and a change outside the scope each cost an attempt and leave their reason', t => {
  const { run, job } = started(t, 'grep -qs fixed one.txt || test ! -f one.txt');
  run('close one', undefined, /FAIL at check/);
  write(job.path, 'one.txt', 'fixed');
  write(job.path, 'other.txt', '');
  run('close one', undefined, /other\.txt/);
  const { remaining, failures } = run('status');
  assert.equal(remaining, 1);
  assert.match(failures[0].evidence, /check/);
  assert.match(failures[1].evidence, /other\.txt/);
});

for (const [problem, gate, message] of [
  ['a missing tool', 'test ! -f one.txt || absent-tool', /absent-tool|not found/],
  ['a check that rewrites files', 'test ! -f one.txt || echo snapshot > user', /changed/],
]) {
  test(problem + ' stops the close without costing an attempt', t => {
    const { run, job } = started(t, gate);
    run('close one', undefined, message);
    const { remaining, failures, tasks } = run('status');
    assert.equal(remaining, 3);
    assert.deepEqual(failures, []);
    assert.equal(tasks[0].state, 'running');
    assert.equal(git(job.path, 'rev-parse', 'HEAD'), job.base);
  });
}

test('conflicting staged changes are reported before the checks run and cost no attempt', t => {
  const { root, run, job } = started(t, 'test ! -f one.txt || touch ../ran');
  git(job.path, 'add', 'one.txt');
  write(job.path, 'one.txt', 'two');
  run('close one', undefined, /staged/i);
  assert.ok(!existsSync(join(root, 'ran')));
  assert.equal(run('status').remaining, 3);
});

test('input with an unknown key is rejected instead of losing it', t => {
  const { run } = fixture(t);
  run('start');
  run('baseline');
  run('plan', { ...plan(task('one')), notes: 'Ask Ana' }, /notes/);
  run('plan', plan({ ...task('one'), resources: ['db'] }), /resources/);
  run('plan', plan(task('one')));
  run('revise one', { brief: 'Write one', after: [] }, /after/);
  run('hold one', { question: 'Why?', options: ['a'] }, /options/);
  run('hold one', { question: 'Why?' });
  run('answer one', { answer: 'Because', brief: 'Write one', reason: 'x' }, /reason/);
  run('answer one', { answer: 'Because', brief: 'Write one', files: ['../outside'] }, /file list/);
  assert.equal(run('status').tasks[0].state, 'held');
});

test('a plan with invalid tasks, request, spec or decisions is rejected whole and can be sent again', t => {
  const { run } = fixture(t);
  run('start');
  run('baseline');
  const one = task('one');
  const decision = { question: 'Which text?', answer: 'one', source: 'user' };
  for (const [change, message] of [
    [{ tasks: 'one' }, /expected tasks/i], [{ tasks: [] }, /expected tasks/i],
    [{ tasks: [{ ...one, id: '../one' }] }, /invalid or duplicate/i], [{ tasks: [one, one] }, /invalid or duplicate/i],
    [{ tasks: [{ ...one, brief: ' ' }] }, /invalid or duplicate/i],
    [{ tasks: [{ ...one, files: 'one.txt' }] }, /file list/i], [{ tasks: [{ ...one, files: [] }] }, /file list/i],
    [{ tasks: [{ ...one, after: 'zero' }] }, /invalid dependencies/i], [{ tasks: [{ ...one, after: [''] }] }, /invalid dependencies/i],
    [{ spec: 'One\n\n# Rules\nTwo' }, /# Rules/], [{ spec: 'One\nTwo\n One ' }, /repeated.*One/i],
    [{ request: '' }, /request and spec/i], [{ spec: ' ' }, /request and spec/i],
    [{ decisions: decision }, /expected decisions/i], [{ decisions: [{ ...decision, answer: '' }] }, /needs a question/i],
  ]) run('plan', { ...plan(one), ...change }, message);
  assert.equal(run('status').revision, 0);
  assert.equal(run('plan', plan(one)).tasks.length, 1);
});

test('each command is refused outside its moment and leaves the job as it was', t => {
  const { run } = fixture(t);
  const job = run('start');
  run('dispatch', undefined, /no active plan/i);
  run('review', undefined, /integrate all/i);
  run('correct', { spec: 'Other' }, /finish current/i);
  run('baseline');
  run('plan', plan(task('one'), task('two', ['one'])));
  const planned = run('status');
  run('plan', plan(task('other')), /plan exists/i);
  run('baseline', { gate: [{ run: 'true' }] }, /already established/i);
  run('answer one', { answer: 'Yes', brief: 'Write one' }, /held/i);
  run('hold one', { question: ' ' }, /question/i);
  assert.deepEqual(run('status'), planned);

  const { revision } = run('hold one', { question: 'Why?' });
  run('dispatch', undefined, /no ready task/i);
  run('answer one', { answer: '', brief: 'Write one' }, /answer/i);
  run('answer one', { answer: 'Because', brief: ' ' }, /brief/i);
  assert.equal(run('answer one', { answer: 'Because', brief: 'Write one' }).revision, revision + 1);
  write(job.path, 'stray', 'mine');
  run('dispatch', undefined, /uncommitted/i);
  rmSync(join(job.path, 'stray'));
  run('dispatch');
  run('review', undefined, /integrate all/i);
  run('correct', { spec: 'Other' }, /finish current/i);
  write(job.path, 'one.txt', 'one');
  run('close one');
  run('hold one', { question: 'Again?' }, /task/i);
});

test('a baseline check that commits or switches branch does not pass', t => {
  for (const [gate, message] of [['git switch -qc other', /branch changed/i],
    ['git commit -q --allow-empty -m extra', /HEAD changed/]]) {
    const { run } = fixture(t, gate);
    run('start');
    run('baseline', undefined, message);
  }
});

test('an interrupted baseline does not keep the pass of an earlier gate', t => {
  const { run } = fixture(t, null);
  run('start');
  assert.equal(run('baseline', { gate: [{ run: 'true' }] }).baseline, 'pass');
  run('baseline', { gate: [{ run: 'kill -9 $PPID' }] }, /gate/);
  run('plan', plan(task('one')), /baseline/i);
});

test('starting never takes over an existing job or folder', t => {
  const { run, root, original } = fixture(t);
  mkdirSync(join(root, 'original-hands-off-shop'));
  run('start', undefined, /path exists/i);
  assert.equal(git(original, 'branch', '--list', 'hands-off/*'), '');
  rmSync(join(root, 'original-hands-off-shop'), { recursive: true });
  const job = run('start');
  git(original, 'worktree', 'remove', job.path);
  run('start', undefined, /job exists/i);
  run('start', undefined, /lowercase job ID/, original, undefined, '../shop');
  assert.ok(!existsSync(join(original, '.git/shop')));
});

test('a job refuses a replaced worktree and a saved state that is not its own', t => {
  const { run, root, original } = fixture(t);
  const job = run('start');
  const moved = join(root, 'moved');
  renameSync(job.path, moved);
  symlinkSync(moved, job.path);
  run('status', undefined, /identity/i);
  rmSync(job.path);
  git(original, 'clone', '-q', '-b', job.branch, original, job.path);
  run('status', undefined, /identity/i);
  rmSync(job.path, { recursive: true });
  renameSync(moved, job.path);
  const state = run('status');

  const saved = join(original, '.git/hands-off');
  cpSync(join(saved, 'shop'), join(saved, 'copy'), { recursive: true });
  run('status', undefined, /unknown job/i, original, undefined, 'copy');
  for (const change of [{ version: 2 }, { repo: root }]) {
    write(saved, 'shop/job.json', JSON.stringify({ ...state, ...change }));
    run('status', undefined, /unknown job/i);
  }
});

test('a commit made while a task runs is reported with a remedy that keeps its changes', t => {
  const { run, job } = started(t);
  git(job.path, 'add', '.');
  git(job.path, 'commit', '-qm', 'by hand');
  run('status', undefined, /unexpected job HEAD.*task one is running/i);
  // The message has to be enough to continue.
  git(job.path, 'reset', '-q', '--soft', job.base);
  const { head, remaining } = run('close one');
  assert.equal(git(job.path, 'show', head + ':one.txt'), 'one');
  assert.equal(remaining, 3);
});

test('a commit made between tasks joins the job as a new revision', t => {
  const { run } = fixture(t);
  const job = run('start');
  run('baseline');
  const { revision } = run('plan', plan(task('one'), task('two')));
  run('hold two', { question: 'Which text?' });
  write(job.path, 'user', 'by hand');
  git(job.path, 'commit', '-qam', 'by hand');
  const head = git(job.path, 'rev-parse', 'HEAD');
  const adopted = run('status');
  assert.deepEqual([adopted.head, adopted.revision, adopted.status, adopted.base], [head, revision + 1, 'active', job.base]);
  assert.deepEqual(adopted.adopted, [{ from: job.base, to: head }]);
  assert.deepEqual(run('status'), adopted);
  run('dispatch');
  assert.equal(run('status').tasks[0].base, head);
});

test('a commit made before planning needs its own passing baseline', t => {
  const { run } = fixture(t, 'grep -q base user');
  const job = run('start');
  run('baseline');
  write(job.path, 'user', 'broken');
  git(job.path, 'commit', '-qam', 'by hand');
  run('plan', plan(task('one')), /baseline/i);
  run('baseline', undefined, /FAIL/);
  write(job.path, 'user', 'base again');
  git(job.path, 'commit', '-qam', 'repair');
  assert.equal(run('baseline').baseline, 'pass');
  assert.equal(run('plan', plan(task('one'))).status, 'active');
});

test('a commit made by hand does not renew an exhausted budget', t => {
  const { run, root, job } = started(t, 'test ! -f ../block');
  run('close one');
  write(root, 'block', '');
  for (let i = 0; i < 3; i++) run('review', undefined, /FAIL/);
  assert.equal(run('status').status, 'exhausted');
  git(job.path, 'commit', '-q', '--allow-empty', '-m', 'by hand');
  const { status, remaining } = run('status');
  assert.deepEqual([status, remaining], ['exhausted', 0]);
});

// Runs `command` where Git would create the worktree, then kills the coordinator.
function interruptStart({ run, root }, command) {
  const real = execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim();
  mkdirSync(join(root, 'bin'));
  write(root, 'bin/git', `#!/bin/sh
git="${real}"
case " $* " in *" worktree add "*) ${command || ':'}; echo killed >&2; kill -9 $PPID; exit 1;; esac
exec "$git" "$@"
`);
  chmodSync(join(root, 'bin/git'), 0o755);
  const { PATH } = process.env;
  process.env.PATH = join(root, 'bin') + ':' + PATH;
  try { run('start', undefined, /^/); } finally { process.env.PATH = PATH; }
}

for (const [moment, command] of [
  ['before the worktree exists', ''],
  ['with only the branch created', '"$git" branch hands-off/shop'],
  ['before the job records the worktree', '"$git" "$@"'],
]) {
  test('a start interrupted ' + moment + ' can be repeated', t => {
    const p = fixture(t);
    const { run, original } = p;
    interruptStart(p, command);
    run('status', undefined, /start/i);
    write(original, 'user', 'later');
    git(original, 'commit', '-qam', 'later');
    const job = run('start');
    assert.equal(job.status, 'setup');
    assert.equal(job.base, git(original, 'rev-parse', 'HEAD^'));
    assert.equal(git(job.path, 'rev-parse', 'HEAD'), job.base);
    assert.equal(readFileSync(join(job.path, 'user'), 'utf8'), 'base');
    assert.equal(run('baseline').baseline, 'pass');
    run('start', undefined, /job exists/i);
  });
}

test('repeating a start refuses a folder of the user or a half-written worktree', t => {
  const p = fixture(t);
  const path = p.original + '-hands-off-shop';
  interruptStart(p, '');
  mkdirSync(path);
  p.run('start', undefined, /not a git repository/i);
  rmSync(path, { recursive: true });
  git(p.original, 'worktree', 'add', '-qb', 'hands-off/shop', path);
  rmSync(join(path, 'user'));
  p.run('start', undefined, /uncommitted/i);
  git(path, 'restore', 'user');
  assert.equal(p.run('start').status, 'setup');
});

test('starting never adopts a branch of the user', t => {
  const { run, original } = fixture(t);
  git(original, 'branch', 'hands-off/shop');
  run('start', undefined, /branch exists/i);
  assert.deepEqual(run('list'), []);
});

test('a job started from another job or its review copy begins at the project', t => {
  const { run, job, original } = started(t);
  run('close one');
  const { path } = run('review');
  for (const [id, cwd] of [['next', job.path], ['after', path]]) {
    run('start', undefined, null, cwd, undefined, id);
    const next = run('status', undefined, null, cwd, undefined, id);
    assert.equal(next.base, job.base);
    assert.equal(next.original, original);
    assert.equal(next.path, original + '-hands-off-' + id);
  }
  // A worktree of the user is a project checkout like any other.
  git(original, 'worktree', 'add', '-qb', 'mine', original + '-mine');
  write(original + '-mine', 'user', 'mine');
  git(original + '-mine', 'commit', '-qam', 'mine');
  const own = run('start', undefined, null, original + '-mine', undefined, 'own');
  assert.equal(own.base, git(original, 'rev-parse', 'mine'));
});

test('a corrected or answered spec has to be a list of distinct criteria too', t => {
  const { run } = started(t);
  run('hold one', { question: 'Why?' });
  run('answer one', { answer: 'Because', brief: 'Write one', spec: 'Same\nSame' }, /repeated.*Same/i);
  run('answer one', { answer: 'Because', brief: 'Write one' });
  run('close one');
  run('correct', { spec: '## Behaviour' }, /## Behaviour/);
  assert.equal(run('status').revision, 2);
});

test('an answer can add the document that records it to the task', t => {
  const { run, job } = started(t);
  run('hold one', { question: 'Which text?' });
  run('answer one', { answer: 'one', brief: 'Write one and record the rule', files: ['one.txt', 'RULES.md'] });
  assert.deepEqual(run('status').tasks[0].files, ['one.txt', 'RULES.md']);
  write(job.path, 'one.txt', 'one');
  write(job.path, 'RULES.md', 'The text is one.');
  run('close one');
  assert.equal(git(job.path, 'show', '--name-only', '--format=', 'HEAD'), 'RULES.md\none.txt');
});

test('a state change prints what the next step needs, and status the whole job', t => {
  const { run, job } = started(t);
  const next = run('hold one', { question: 'Which text?' });
  assert.deepEqual(next.tasks, [{ id: 'one', state: 'held', question: 'Which text?' }]);
  const { tasks: [one], ...rest } = run('answer one', { answer: 'one', brief: 'Write the word one' });
  assert.match(readFileSync(one.file, 'utf8'), /Write the word one/);
  assert.deepEqual([one.id, one.state, rest.path, rest.remaining], ['one', 'running', job.path, 3]);
  assert.doesNotMatch(JSON.stringify([one, rest]), /Add files|contains its name|the word one/);
  const { requests, spec, decisions, tasks } = run('status');
  assert.deepEqual([requests, spec, decisions[0].answer, tasks[0].brief],
    [['Add files'], 'Each file contains its name', 'one', 'Write the word one']);
});

test('project output stays in a log, and a failure shows only its end', t => {
  const { run, job } = started(t, 'seq -f "line %g" 1000; test ! -f one.txt || grep -q fixed one.txt');
  run('close one', undefined, /FAIL at check/);
  assert.match(run.stderr, /line 1000\n/);
  assert.doesNotMatch(run.stderr, /line 900\n/);
  const [log] = run.stderr.match(/\/\S.*\.log/);
  assert.match(readFileSync(log, 'utf8'), /^line 1\n[^]*line 1000\n/);
  write(job.path, 'one.txt', 'fixed');
  run('close one');
  assert.match(run.stderr, /gate: pass/);
  assert.doesNotMatch(run.stderr, /line \d/);
});

test('a failed setup shows the end of its output too', t => {
  const { run } = fixture(t);
  run('start');
  run(['baseline', 'seq -f "line %g" 1000; exit 1'], undefined, /line 1000\n[^]*setup failed/i);
  assert.doesNotMatch(run.stderr, /line 900\n/);
  run(['baseline', 'echo installed']);
  assert.doesNotMatch(run.stderr, /^installed/m);
});

const gone = (p, id = 'shop') => {
  assert.deepEqual(p.run('list').map(j => j.id).filter(other => other === id), []);
  assert.ok(!existsSync(join(p.original, '.git/hands-off', id)));
  assert.ok(!existsSync(p.original + '-hands-off-' + id));
  assert.doesNotMatch(git(p.original, 'worktree', 'list'), new RegExp('hands-off-' + id));
};

test('abandoning a merged job removes its folders, state and branch, and nothing else', t => {
  const p = started(t);
  const { run, original, job } = p;
  run('close one');
  const { path, scratch } = run('review');
  write(path, 'probe', 'left behind');
  run('start', undefined, null, original, undefined, 'other');
  git(original, 'merge', '-q', '--ff-only', job.branch);
  write(original, 'note', 'mine');
  // From inside the folder that goes away.
  assert.deepEqual(run('abandon', undefined, null, job.path), { id: 'shop', status: 'abandoned' });
  gone(p);
  assert.ok(!existsSync(path) && !existsSync(scratch));
  assert.equal(git(original, 'branch', '--list', job.branch), '');
  assert.equal(readFileSync(join(original, 'note'), 'utf8'), 'mine');
  assert.equal(run('status', undefined, null, original, undefined, 'other').status, 'setup');
  assert.equal(run('start').base, git(original, 'rev-parse', 'HEAD'));
});

test('abandoning a job keeps a branch whose commits are nowhere else', t => {
  const p = started(t);
  p.run('close one');
  const head = git(p.job.path, 'rev-parse', 'HEAD');
  assert.deepEqual(p.run('abandon'), { id: 'shop', status: 'abandoned', kept: p.job.branch });
  gone(p);
  assert.equal(git(p.original, 'rev-parse', p.job.branch), head);
});

test('abandoning refuses while the worktree holds uncommitted work', t => {
  const { run, job } = started(t);
  git(job.path, 'config', 'status.showUntrackedFiles', 'no');
  run('abandon', undefined, /uncommitted/i);
  assert.equal(readFileSync(join(job.path, 'one.txt'), 'utf8'), 'one');
  assert.equal(run('status').tasks[0].state, 'running');
  rmSync(join(job.path, 'one.txt'));
  // The folder may now serve something else.
  git(job.path, 'switch', '-qc', 'mine');
  run('abandon', undefined, /branch changed/i);
  git(job.path, 'switch', '-q', job.branch);
  run('abandon');
  assert.ok(!existsSync(job.path));
});

test('abandoning finishes when the folder is already gone', t => {
  const p = started(t);
  rmSync(p.job.path, { recursive: true });
  p.run('status', undefined, /./);
  p.run('abandon');
  gone(p);
});

test('abandoning an interrupted start clears it and spares a folder of the user', t => {
  const p = fixture(t);
  const path = p.original + '-hands-off-shop';
  interruptStart(p, '"$git" branch hands-off/shop');
  mkdirSync(path);
  write(path, 'note', 'mine');
  p.run('abandon', undefined, /not a git repository/i);
  assert.equal(readFileSync(join(path, 'note'), 'utf8'), 'mine');
  rmSync(path, { recursive: true });
  p.run('abandon');
  gone(p);
  assert.equal(git(p.original, 'branch', '--list', 'hands-off/*'), '');
});
