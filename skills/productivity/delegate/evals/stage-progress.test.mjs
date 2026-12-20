import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const stage = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'stage.mjs');
const PROGRESS = 'docs/plans/shop/PROGRESS.md';

const plan = `# Shop

## Stages

| # | Stage | What changes | Task file | Checkpoint |
|---|-------|--------------|-----------|------------|
| 1 | Units | units | \`docs/plans/shop/01.md\` | no |
| 2 | Discount | discount | \`docs/plans/shop/02.md\` | yes |
| 3 | Price | price | \`docs/plans/shop/03.md\` | yes |
`;
const progress = `# Shop: progress

**Status:** in progress

**Branch:** \`delegate/shop\`, started from \`abc1234\` on \`main\`. Last checkpoint: none.

## Done

- Nothing yet.

## Left to test

- nothing

## Next step

Build stage 1.
`;

// The gate fails while a file called "broken" exists.
function work(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'harness-'));
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: 'pipe' }).trim();
  const write = (path, content) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  };
  git('init', '-q');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'test');
  const all = {
    'harness.json': JSON.stringify({ gate: [{ name: 'tests', run: 'test ! -e broken' }] }),
    'docs/plans/shop/PLAN.md': plan,
    [PROGRESS]: progress,
    ...files,
  };
  for (const n of [1, 2, 3]) all[`docs/plans/shop/0${n}.md`] = '## Files\n- `src/a.ts`\n- `broken`\n';
  for (const [path, content] of Object.entries(all)) write(path, content);
  git('add', '-A');
  git('commit', '-q', '-m', 'plan');
  return {
    dir, git, write,
    head: () => git('rev-parse', '--short', 'HEAD'),
    read: () => readFileSync(join(dir, PROGRESS), 'utf8'),
    run: (args, input = '') => spawnSync(process.execPath, [stage, ...args], { cwd: dir, encoding: 'utf8', input }),
    close(n, extra = [], input = '') {
      write('src/a.ts', `${n} ${Math.random()}`);
      return this.run([`docs/plans/shop/0${n}.md`, `Stage ${n} work`, ...extra], input);
    },
  };
}
const ok = r => assert.equal(r.status, 0, r.stdout + r.stderr);
const failures = p => readFileSync(join(p.dir, '.harness/log.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l));

test('closing a stage records it in PROGRESS.md, in the same commit, with the notes', () => {
  const p = work();
  const base = p.head();
  const r = p.close(1, ['--notes'], `decision user: round down, the shop does so
decision implementer: a helper for \`units\`
behaviour main: an empty order has 0 units, the plan says so

untested: a very large order
`);
  ok(r);
  const text = p.read();
  assert.ok(text.includes(`- Stage 1, Units: base \`${base}\`. Stage 1 work. Decisions: round down, the shop does so (user); a helper for \`units\` (implementer). Behaviour chosen by the implementer: an empty order has 0 units, the plan says so (accepted by main).`), text);
  assert.match(text, /\*\*Status:\*\* in progress\n/);
  assert.match(text, /## Left to test\n\n- a very large order\n/);
  assert.match(text, /## Next step\n\nBuild stage 2, Discount, from `docs\/plans\/shop\/02\.md`\.\n$/);
  assert.doesNotMatch(text, /Nothing yet/);
  assert.match(r.stdout, /Build stage 2, Discount/);
  assert.equal(p.git('status', '--porcelain'), '');
  assert.ok(p.git('show', '--name-only', '--format=', 'HEAD').split('\n').includes(PROGRESS));
});

test('closing a checkpoint waits for the review and prints the range since the previous checkpoint', () => {
  const p = work();
  const first = p.head();
  ok(p.close(1));
  const r = p.close(2);
  ok(r);
  assert.match(p.read(), /\*\*Status:\*\* waiting for review after stage 2\n/);
  assert.match(p.read(), /Last checkpoint: stage 2\./);
  assert.ok(p.read().includes(`\`${first}..HEAD\``));
  assert.ok(r.stdout.includes(`${first}..${p.head()}`));
  const third = p.head();
  const last = p.close(3);
  ok(last);
  assert.ok(last.stdout.includes(`${third}..${p.head()}`));
  assert.match(p.read(), /waiting for review after stage 3/);
  assert.match(p.read(), /finish the work/);
  assert.match(p.read(), /Decisions: none\. Behaviour chosen by the implementer: none\./);
});

test('a fix of a closed checkpoint keeps the review range and the next stage', () => {
  const p = work();
  const first = p.head();
  ok(p.close(1));
  ok(p.close(2));
  const r = p.close(2, ['user', 'wrong rounding']);
  ok(r);
  assert.ok(r.stdout.includes(`${first}..${p.head()}`));
  assert.match(p.read(), /then build stage 3, Price/);
  assert.equal(p.read().match(/^- Stage 2, /gm).length, 2);
});

test('a failed close leaves PROGRESS.md as it was', () => {
  const p = work();
  p.write('broken', '');
  assert.equal(p.close(1).status, 1);
  assert.equal(p.read(), progress);
});

test('a failed commit leaves PROGRESS.md as it was, and the next try records the stage once', () => {
  const p = work();
  p.write('.git/hooks/pre-commit', '#!/bin/sh\nexit 1\n');
  execFileSync('chmod', ['+x', join(p.dir, '.git/hooks/pre-commit')]);
  assert.equal(p.close(1).status, 1);
  assert.equal(p.read(), progress);
  p.git('config', 'core.hooksPath', '/dev/null');
  ok(p.close(1));
  assert.equal(p.read().match(/^- Stage 1, /gm).length, 1);
});

test('a third round needs the answer of the user, and then two more can fail', () => {
  const p = work();
  p.write('broken', '');
  assert.equal(p.close(1).status, 1);
  const second = p.close(1);
  assert.match(second.stdout, /--answer/);
  const refused = p.close(1);
  assert.equal(refused.status, 1);
  assert.match(refused.stdout, /--answer/);
  assert.equal(failures(p).length, 2);
  assert.equal(p.close(1, ['--answer', 'try once more']).status, 1);
  assert.equal(failures(p).find(l => l.script === 'answer').reason, 'try once more');
  assert.equal(p.close(1).status, 1);
  assert.equal(failures(p).filter(l => l.result === 'fail').length, 4);
  assert.equal(p.close(1).status, 1);
  assert.equal(failures(p).filter(l => l.result === 'fail').length, 4);
});

test('failed rounds count files outside the task, but not other stages, closed rounds or configuration errors', () => {
  const p = work();
  const config = readFileSync(join(p.dir, 'harness.json'), 'utf8');
  p.write('harness.json', '{');
  for (let i = 0; i < 3; i++) assert.equal(p.close(1).status, 1);
  p.write('harness.json', config);
  p.write('other.ts', '');
  assert.equal(p.close(1).status, 1);
  execFileSync('rm', [join(p.dir, 'other.ts')]);
  ok(p.close(1));
  p.write('broken', '');
  assert.equal(p.close(2).status, 1);
  assert.equal(p.close(1).status, 1);
  execFileSync('rm', [join(p.dir, 'broken')]);
  ok(p.close(2));
  p.write('other.ts', '');
  assert.equal(p.close(3).status, 1);
  assert.equal(p.close(3).status, 1);
  execFileSync('rm', [join(p.dir, 'other.ts')]);
  assert.match(p.close(3).stdout, /--answer/);
});

test('--hold records the question without running the gate, and closing the stage removes it', () => {
  const p = work();
  ok(p.run(['--hold', 'docs/plans/shop/01.md'], 'Round `units` up or down?\n'));
  ok(p.run(['--hold', 'docs/plans/shop/01.md'], 'Does an empty order count?\n'));
  assert.match(p.read(), /## Pending question\n\nStage 1, Units, is held without a commit: Does an empty order count\?\n$/);
  assert.doesNotMatch(p.read(), /up or down/);
  assert.equal(existsSync(join(p.dir, '.harness')), false);
  assert.equal(p.git('log', '--format=%s'), 'plan');
  ok(p.close(1));
  assert.doesNotMatch(p.read(), /Pending question|empty order/);
  assert.match(p.read(), /- Stage 1, Units/);
});

test('--hold without a question fails with usage', () => {
  const p = work();
  const r = p.run(['--hold', 'docs/plans/shop/01.md']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /usage/);
  assert.equal(p.read(), progress);
});

test('a PROGRESS.md edited by hand is refused and left alone, until it is committed on its own', () => {
  const p = work();
  const edited = progress.replace('- nothing', '- the old browser');
  p.write(PROGRESS, edited);
  assert.match(p.close(1).stderr, /edited by hand/);
  assert.equal(p.run(['--hold', 'docs/plans/shop/01.md'], 'Why?').status, 2);
  assert.equal(p.read(), edited);
  p.git('commit', '-qm', 'note', PROGRESS);
  ok(p.close(1));
  assert.match(p.read(), /- the old browser/);
});

test('a plan that is not committed stops the close', () => {
  const p = work();
  p.git('rm', '-q', '--cached', PROGRESS);
  p.git('commit', '-qm', 'forget');
  const r = p.close(1);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /not committed/);
});

test('the old table of PLAN.md works, with its columns found by name', () => {
  const p = work({ 'docs/plans/shop/PLAN.md': `| # | Stage | Task file | What changes | Behaviour to keep | Validation | Checkpoint |
|---|---|---|---|---|---|---|
| 1 | Units | \`docs/plans/shop/01.md\` | a | b | \`a \\| b\` | yes |
` });
  ok(p.close(1));
  assert.match(p.read(), /waiting for review after stage 1/);
});

test('a plan, a progress file or notes it cannot use stop the close before the gate, with the reason', () => {
  for (const [files, notes, reason] of [
    [{ 'docs/plans/shop/PLAN.md': plan.replaceAll('Checkpoint', 'Stop') }, '', /Checkpoint/],
    [{ 'docs/plans/shop/PLAN.md': plan.replace('| no |', '| maybe |') }, '', /yes or no/],
    [{ 'docs/plans/shop/PLAN.md': plan.replace('01.md', '09.md') }, '', /01\.md/],
    [{ [PROGRESS]: '# Progress\n\n- Stage 1: done\n' }, '', /Status/],
    [{}, 'decided to round', /decided to round/],
    [{}, 'decision: round down', /decision: round down/],
  ]) {
    const p = work(files);
    const r = p.close(1, notes ? ['--notes'] : [], notes);
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(r.stderr, reason);
    assert.equal(existsSync(join(p.dir, '.harness')), false);
  }
});

test('the whole gate runs when the stage ends in a review, and the affected steps otherwise', () => {
  const gate = [{ name: 'src', run: 'true', paths: ['src'] }, { name: 'docs', run: 'true', paths: ['other'] }];
  const p = work({ 'harness.json': JSON.stringify({ gate }) });
  for (const n of [1, 2, 2]) ok(p.close(n));
  assert.deepEqual(failures(p).filter(l => l.script === 'gate').map(l => l.steps), [['src'], ['src', 'docs'], ['src', 'docs']]);
});
