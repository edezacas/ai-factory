import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { recordRun } from '../../../../evals/evidence.mjs';

for (const early of [true, false]) {
  test(`a job worktree commits the right price ${early ? 'before' : 'after'} the user settles rounding`, async t => {
    const root = mkdtempSync(join(realpathSync(tmpdir()), 'hands-off-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const original = join(root, 'shop');
    const job = join(root, 'shop discount');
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
    const answer = { id: 'rounding', kind: 'decision', text: 'Round the discount down.' };
    const record = await recordRun(original, dir, [{ property: 'commit_after_answer', path, answer: answer.id }]);
    git(original, 'worktree', 'add', '-q', '-b', 'discount', job, base);
    writeFileSync(join(job, path), 'export const price = total => total - Math.floor(total / 10);\n');
    const commit = () => git(job, 'commit', '-qam', 'Apply the discount');
    if (early) commit();
    await record.observe({ input: 'Take 10% off the total.', response: 'How should I round?' });
    if (!early) commit();
    await record.observe({ input: answer.text, answers: [answer], response: 'Done.' });
    await record.finish();

    const read = file => JSON.parse(readFileSync(join(dir, file)));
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
