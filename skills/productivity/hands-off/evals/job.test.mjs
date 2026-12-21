import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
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

test('a revised task can include a discovered file without taking another worker’s scope', t => {
  const { run } = fixture(t);
  run('start');
  run('baseline');
  run('plan', plan(task('one'), task('two'), task('three', ['one'])));
  const [one] = run('dispatch').tasks;
  const brief = 'Add one and its regression test';
  run('revise one', { brief, files: ['two.txt'] }, /conflict/i);
  run('revise one', { brief, files: ['../outside'] }, /file list/);
  const update = run('revise one', { brief, files: ['one.txt', 'test.txt'] });
  assert.equal(update.tasks[0].base, one.base);
  assert.match(readFileSync(one.file, 'utf8'), /regression test[^]*test.txt/);
  const revised = run('revise three', { brief: 'Use the new contract' });
  assert.deepEqual(revised.tasks[2].after, ['one']);
  write(one.path, 'one.txt', 'one');
  write(one.path, 'test.txt', 'test');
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

test('a failing baseline stays visible, an empty fallback gate cannot pass', t => {
  const { run } = fixture(t, null, 'claude-code');
  run('start');
  run('baseline', { gate: [] }, /gate/);
  run('baseline', { gate: [{ name: 'broken', run: 'exit 1' }] }, /FAIL/);
  assert.equal(run('status').baseline, 'fail');
  run('plan', plan(task('one')));
});

test('two eligible workers overlap, integrate in reverse order and unblock a dependent task', async t => {
  const { run } = fixture(t);
  const job = run('start');
  run('baseline');
  run('plan', plan(task('one'), task('two'), task('three', ['one','two'])));
  const [a, b, c] = run('dispatch').tasks;
  assert.equal(c.state, 'pending');
  assert.equal(b.state, 'running');
  assert.equal(new Set([job.path, a.path, b.path]).size, 3);
  assert.equal(a.base, b.base);
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  await Promise.all([[a,b],[b,a]].map(([mine, other]) => promisify(execFile)(process.execPath, ['-e', `
    const fs = require('node:fs');
    fs.writeFileSync(process.argv[1], process.argv[1]);
    const poll = setInterval(() => { if (fs.existsSync(process.argv[2])) clearInterval(poll) }, 10);
  `, mine.id + '.txt', join(other.path, other.id + '.txt')], { cwd: mine.path, timeout: 5000 })));
  run('close two');
  run('integrate two');
  run('dispatch', undefined, /ready/);
  run('close one');
  run('integrate one');
  const last = run('dispatch').tasks[2];
  assert.equal(last.state, 'running');
  for (const id of ['one', 'two']) assert.equal(git(last.path, 'show', 'HEAD:' + id + '.txt'), id + '.txt');
  write(a.path, 'private', 'save me');
  run('cleanup');
  assert.ok(existsSync(a.path));
  assert.ok(!existsSync(b.path));
  assert.ok(existsSync(job.path));
});

test('serial fallback, dependencies and exclusive resources constrain dispatch', t => {
  const { run } = fixture(t);
  run('start');
  run('baseline');
  run('plan', plan(task('a',['b']), task('b',['a'])), /cyclic/);
  run('plan', plan(task('a',['absent'])), /dependency/);
  run('plan', plan(...['a','b','c'].map(id => ({ ...task(id), resources: ['db'] }))));
  assert.deepEqual(run('dispatch').tasks.map(t => t.state), ['running','pending','pending']);
  run('hold a', { question: 'Which price?' });
  assert.equal(run('dispatch serial').tasks[1].state, 'running');
});

test('parallel passes cannot hide a combined regression', t => {
  const { run } = fixture(t, 'test ! -e a.txt || test ! -e b.txt || grep fixed b.txt');
  const job = run('start');
  run('baseline');
  run('plan', plan(task('a'), task('b')));
  const [a,b] = run('dispatch').tasks;
  for (const worker of [a,b]) {
    write(worker.path, worker.id + '.txt', worker.id);
    run('close ' + worker.id);
  }
  run('integrate a');
  const first = git(job.path, 'rev-parse', 'HEAD');
  run('integrate b', undefined, /Close failed/);
  assert.equal(git(job.path, 'rev-parse', 'HEAD'), first);
  const held = run('status');
  assert.equal(held.remaining, 2);
  assert.equal(held.tasks[1].state, 'running');
  write(job.path, 'b.txt', 'fixed');
  const done = run('close b');
  assert.equal(done.tasks[1].state, 'integrated');
  assert.equal(git(job.path, 'show', 'HEAD:b.txt'), 'fixed');
});

test('a late answer waits for the exclusive resource before resuming the same worktree', t => {
  const { run } = fixture(t);
  run('start');
  run('baseline');
  run('plan', plan(...['a','b'].map(id => ({ ...task(id), resources: ['db'] }))));
  const [a] = run('dispatch').tasks;
  run('hold a', { question: 'Approve a?' });
  const b = run('dispatch').tasks[1];
  assert.equal(b.state, 'running');
  const held = run('answer a', { answer: 'yes', brief: 'Write a' });
  assert.equal(held.tasks[0].state, 'pending');
  write(b.path, 'b.txt', 'b');
  run('close b');
  run('integrate b');
  const resumed = run('dispatch').tasks[0];
  assert.equal(resumed.path, a.path);
  assert.equal(resumed.state, 'running');
});

test('a checked change conflicting with a later integration stays recoverable', t => {
  const { run } = fixture(t);
  const job = run('start');
  run('baseline');
  run('plan', plan(task('a'), { ...task('b'), files: ['a.txt'] }));
  const [a] = run('dispatch').tasks;
  write(a.path, 'a.txt', 'first');
  run('close a');
  const b = run('dispatch').tasks[1];
  write(b.path, 'a.txt', 'second');
  run('close b');
  run('integrate a');
  run('integrate b', undefined, /apply|conflict/);
  const repair = run('status').tasks[1];
  assert.equal(repair.state, 'running');
  assert.equal(repair.path, job.path);
  assert.equal(readFileSync(join(job.path, 'a.txt'), 'utf8'), 'first');
  write(job.path, 'a.txt', 'combined');
  run('close b');
  assert.equal(git(job.path, 'show', 'HEAD:a.txt'), 'combined');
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
  assert.ok(jobs.some(j => j.path === first.path && j.status === 'active'));
  assert.doesNotMatch(JSON.stringify(jobs), /Private question|Add files/);
  assert.notEqual(first.path, second.path);
  assert.equal(git(original, 'branch', '--show-current'), 'main');
  assert.equal(readFileSync(join(original, 'user'), 'utf8'), 'not committed');
});

test('serial dispatch preserves the held checkout while independent tasks proceed', t => {
  const { run } = fixture(t);
  run('start');
  run('baseline');
  run('plan', plan(task('a'), task('b')));
  const [a] = run('dispatch serial').tasks;
  write(a.path, 'a.txt', 'draft');
  run('hold a', { question: 'Use a?' });
  const b = run('dispatch serial').tasks[1];
  assert.notEqual(b.path, a.path);
  assert.equal(run('answer a', { answer: 'yes', brief: 'Add a' }).tasks[0].state, 'pending');
  write(b.path, 'b.txt', 'done');
  run('close b');
  const resumed = run('dispatch serial').tasks[0];
  assert.equal(resumed.path, a.path);
  assert.equal(readFileSync(join(resumed.path, 'a.txt'), 'utf8'), 'draft');
});
