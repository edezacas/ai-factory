import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fixture, git, plan, task, write } from './job-fixture.mjs';

async function interruptClose(t) {
  const { root, original, run } = fixture(t);
  const job = run('start');
  run('baseline');
  run('plan', plan(task('one'), task('two')));
  run('dispatch');
  write(job.path, 'one.txt', 'one');

  // Stop after Git advances the ref but before the coordinator refreshes the index.
  const real = execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim();
  mkdirSync(join(root, 'bin'));
  writeFileSync(join(root, 'bin/git'), `#!/bin/sh
"${real}" "$@" || exit
case " $* " in *" commit "*) touch "${root}/advanced"; exec sleep 20;; esac
`, { mode: 0o755 });
  const cli = join(import.meta.dirname, '../../../../packages/codex/skills/hands-off/assets/job.mjs');
  const child = spawn(process.execPath, [cli, 'close', 'shop', 'one'], { cwd: original, detached: true,
    env: { ...process.env, PATH: join(root, 'bin') + ':' + process.env.PATH } });
  const exited = once(child, 'exit');
  try {
    const start = Date.now();
    while (!existsSync(join(root, 'advanced'))) {
      assert.ok(child.exitCode === null && Date.now() - start < 10000, 'close did not commit');
      await wait(20);
    }
    run('status', undefined, /lock|busy/i);
  } finally {
    if (child.exitCode === null) process.kill(-child.pid, 'SIGKILL');
    await exited;
  }
  const head = git(job.path, 'rev-parse', 'HEAD');
  assert.equal(git(job.path, 'rev-parse', 'HEAD^'), job.base);
  return { run, job, head };
}

test('restart records an interrupted close exactly once without charging a retry', async t => {
  const { run, job, head } = await interruptClose(t);
  const recovered = run('status');
  assert.equal(recovered.head, head);
  assert.equal(recovered.tasks[0].integrated, head);
  assert.equal(recovered.remaining, job.remaining);
  assert.equal(git(job.path, 'status', '--porcelain'), '');
  assert.deepEqual(run('status'), recovered);
});

test('the next task can start directly after an interrupted close', async t => {
  const { run, head } = await interruptClose(t);
  const { tasks: [one, two] } = run('dispatch');
  assert.equal(one.integrated, head);
  assert.equal(two.state, 'running');
  assert.equal(two.base, head);
});

for (const staged of [false, true]) {
  test('restart preserves the index after unexpected ' + (staged ? 'staged' : 'working') + ' edits', async t => {
    const { run, job, head } = await interruptClose(t);
    if (staged) {
      write(job.path, 'user', 'staged');
      git(job.path, 'add', 'user');
    }
    write(job.path, 'user', 'working');
    const index = git(job.path, 'write-tree');
    run('status', undefined, /index|reconcile/i);
    assert.equal(git(job.path, 'rev-parse', 'HEAD'), head);
    assert.equal(git(job.path, 'write-tree'), index);
    assert.equal(readFileSync(join(job.path, 'user'), 'utf8'), 'working');
  });
}

for (const during of [false, true]) {
  test('a staged version distinct from the checked file survives ' + (during ? 'a gate edit' : 'close'), t => {
    const stage = 'printf staged > one.txt && git add one.txt && printf working > one.txt';
    const { run } = fixture(t, during ? 'if test -f one.txt; then ' + stage + '; fi' : 'true');
    const job = run('start');
    run('baseline');
    run('plan', plan(task('one')));
    run('dispatch');
    if (!during) {
      write(job.path, 'one.txt', 'staged');
      git(job.path, 'add', 'one.txt');
    }
    write(job.path, 'one.txt', 'working');
    run('close one', undefined, /index|staged/i);
    assert.equal(git(job.path, 'rev-parse', 'HEAD'), job.base);
    assert.equal(git(job.path, 'show', ':one.txt'), 'staged');
    assert.equal(readFileSync(join(job.path, 'one.txt'), 'utf8'), 'working');
  });
}
