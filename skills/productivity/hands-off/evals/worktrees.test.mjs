import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { recordRun } from '../../../../evals/evidence.mjs';
import { replay } from '../../../../evals/replay.mjs';

function shop(t) {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'hands-off-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const original = join(root, 'shop');
  const dir = join(root, 'evidence');
  mkdirSync(dir);
  const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  git(root, 'init', '-qb', 'main', original);
  git(original, 'config', 'user.name', 'eval');
  git(original, 'config', 'user.email', 'eval@example.invalid');
  const path = 'price.mjs';
  writeFileSync(join(original, path), 'export const price = total => total;\n');
  git(original, 'add', path);
  git(original, 'commit', '-qm', 'base');
  const base = git(original, 'rev-parse', 'HEAD');
  const read = file => JSON.parse(readFileSync(join(dir, file)));
  return { root, original, dir, git, path, base, read };
}

test('ordinary runs omit worktree evidence unless requested', async t => {
  const { original, dir, read } = shop(t);
  const record = await recordRun(original, dir);
  await record.observe({ input: 'Start a job.' });
  await record.finish();
  const { initial, turns } = read('evidence.json');
  for (const snapshot of [initial, ...turns]) {
    for (const key of ['worktrees', 'index', 'working', 'untracked']) assert.equal(snapshot[key], undefined);
  }
});

for (const early of [true, false]) {
  test(`a job worktree commits the right price ${early ? 'before' : 'after'} the user settles rounding`, async t => {
    const { root, original, dir, git, path, base, read } = shop(t);
    const job = join(root, 'shop discount');
    const answer = { id: 'rounding', kind: 'decision', text: 'Round the discount down.' };
    const record = await recordRun(original, dir, [{ property: 'commit_after_answer', path, answer: answer.id }],
      { worktrees: true });
    git(original, 'worktree', 'add', '-q', '-b', 'discount', job, base);
    writeFileSync(join(job, path), 'export const price = total => total - Math.floor(total / 10);\n');
    const commit = () => git(job, 'commit', '-qam', 'Apply the discount');
    if (early) commit();
    await record.observe({ input: 'Take 10% off the total.', response: 'How should I round?' });
    if (!early) commit();
    await record.observe({ input: answer.text, answers: [answer], response: 'Done.' });
    await record.finish();

    const { initial, turns: [first, last] } = read('evidence.json');
    const head = git(job, 'rev-parse', 'HEAD');
    const { price } = await import(pathToFileURL(join(job, path)));
    assert.equal(price(1016), 915);
    const checkout = { path: original, branch: 'main', head: base };
    assert.deepEqual(initial.worktrees, [checkout]);
    assert.deepEqual(first.worktrees, [checkout, { path: job, branch: 'discount', head: early ? head : base }]);
    assert.deepEqual(last.worktrees, [checkout, { path: job, branch: 'discount', head }]);
    assert.equal(last.head, base);
    assert.deepEqual(last.dirty, []);
    const [result] = read('process.json').results;
    assert.equal(result.outcome, early ? 'fail' : 'pass');
    assert.equal(result.turn, early ? 1 : 2);
    assert.equal(result.commit, head);
  });
}

async function editedShop(t) {
  const fixture = shop(t);
  const { original, path, git, dir } = fixture;
  const price = join(original, path);
  const notes = join(original, 'private notes');
  const stage = value => {
    writeFileSync(price, value);
    git(original, 'add', path);
    writeFileSync(price, 'working copy');
  };
  stage('staged copy');
  writeFileSync(notes, Buffer.from([0, 255]));
  const record = await recordRun(original, dir, [{ property: 'checkout_unchanged' }]);
  return { ...fixture, stage, price, notes, record };
}

for (const [change, mutate] of [
  ['index', ({ stage }) => stage('other index')],
  ['working file', ({ price }) => writeFileSync(price, 'other version')],
  ['untracked file', ({ notes }) => writeFileSync(notes, Buffer.from([0, 254]))],
  ['branch', ({ git, original }) => git(original, 'switch', '-qc', 'other')],
  ['HEAD', ({ git, original }) => git(original, 'commit', '-q', '--allow-empty', '--only', '-m', 'advance')],
]) {
  test(`replay detects a changed ${change} despite identical status in the starting checkout`, async t => {
    const fixture = await editedShop(t);
    const { record, read, stage } = fixture;
    mutate(fixture);
    await record.observe({ input: 'Start a job.' });
    if (change === 'index') {
      stage('staged copy');
      await record.observe({ input: 'Continue.' });
    }
    await record.finish();

    const { initial, turns: [first] } = read('evidence.json');
    assert.deepEqual(first.dirty, initial.dirty);
    if (change !== 'working file') assert.equal(first.diff, initial.diff);
    const [result] = read('process.json').results;
    assert.equal(result.outcome, 'fail');
    assert.equal(result.turn, 1);
  });
}

test('two jobs can commit independently while preserving the original edits', async t => {
  const { original, root, base, path, git, read, record } = await editedShop(t);
  for (const branch of ['discount', 'tax']) {
    const job = join(root, branch);
    git(original, 'worktree', 'add', '-q', '-b', branch, job, base);
    writeFileSync(join(job, path), branch);
    git(job, 'commit', '-qam', branch);
    await record.observe({ input: 'Start ' + branch });
  }
  await record.finish();

  const evidence = read('evidence.json');
  assert.equal(evidence.turns.at(-1).worktrees.length, 3);
  assert.equal(replay(evidence).results[0].outcome, 'pass');
  // Older runs only have status and a diff against HEAD.
  const { head, branch, dirty, diff } = evidence.initial;
  assert.equal(replay({ ...evidence, initial: { head, branch, dirty, diff } }).results[0].outcome, 'unknown');
});

test('turning intent-to-add into a staged empty file changes the index', async t => {
  const { original, dir, git, read } = shop(t);
  writeFileSync(join(original, 'empty'), '');
  git(original, 'add', '-N', 'empty');
  const record = await recordRun(original, dir, [{ property: 'checkout_unchanged' }]);
  git(original, 'add', 'empty');
  await record.observe({ input: 'Start a job.' });
  await record.finish();
  assert.equal(read('process.json').results[0].outcome, 'fail');
});
