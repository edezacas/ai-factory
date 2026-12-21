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

const hook = (p, name, body) => {
  const path = '.git/hooks/' + name;
  p.write(path, '#!/bin/sh\n' + body + '\n');
  execFileSync('chmod', ['+x', join(p.dir, path)]);
};

test('a project below the repo root commits only its checked files and keeps the outer index', () => {
  const p = work();
  const project = 'módulo común';
  p.write(project + '/harness.json', '{"gate":[]}');
  p.write(project + '/docs/plans/shop/PLAN.md', plan);
  p.write(project + '/' + PROGRESS, progress);
  p.write(project + '/docs/plans/shop/01.md', '## Files\n- `código nuevo.ts`\n');
  p.git('add', '.');
  p.git('commit', '-qm', 'subproject');
  p.write('other', 'staged');
  p.git('add', 'other');
  p.write('other', 'unstaged');
  p.write('another', 'untracked');
  p.write(project + '/código nuevo.ts', 'code');
  const r = spawnSync(process.execPath, [stage, 'docs/plans/shop/01.md', 'work'], {
    cwd: join(p.dir, project), encoding: 'utf8',
  });
  ok(r);
  assert.deepEqual(p.git('-c', 'core.quotePath=false', 'show', '--format=', '--name-only').split('\n'),
    [project + '/código nuevo.ts', project + '/' + PROGRESS]);
  assert.equal(p.git('show', ':other'), 'staged');
  assert.equal(p.git('status', '--porcelain'), 'AM other\n?? another');
});

test('a rejected commit keeps the real index and cannot reset the first failed round', () => {
  const p = work();
  p.write('broken', '');
  assert.equal(p.close(1).status, 1);
  p.git('add', 'src');
  const before = p.git('write-tree');
  p.git('clean', '-f', '--', 'broken');
  hook(p, 'pre-commit', 'exit 1');
  assert.equal(p.close(1).status, 1);
  assert.equal(p.git('write-tree'), before);
  p.write('broken', '');
  assert.match(p.close(1).stdout, /--answer|answer:/);
});


function interrupt(p, when) {
  // Interrupt the stage process as well as Git, in their own process group.
  hook(p, when, '/bin/kill -KILL -- -"$PROBE_GROUP"');
  const r = spawnSync('bash', ['-c', 'export PROBE_GROUP=$$; exec "$@"', 'test', process.execPath,
    stage, 'docs/plans/shop/01.md', 'work'], { cwd: p.dir, detached: true, encoding: 'utf8' });
  assert.equal(r.signal, 'SIGKILL', r.stderr);
}

test('an interruption inside commit leaves the held question and index intact for a retry', () => {
  const p = work();
  ok(p.run(['--hold', 'docs/plans/shop/01.md'], 'Round?'));
  const before = [p.head(), p.read(), p.git('write-tree')];
  interrupt(p, 'pre-commit');
  assert.deepEqual([p.head(), p.read(), p.git('write-tree')], before);
  p.git('config', 'core.hooksPath', '/dev/null');
  ok(p.close(1));
  assert.equal(p.read().match(/^- Stage 1,/gm).length, 1);
});

test('start reports a committed stage instead of asking the stale question after an interruption', () => {
  const p = work();
  ok(p.run(['--hold', 'docs/plans/shop/01.md'], 'Round?'));
  p.write('src/a.ts', 'work');
  interrupt(p, 'post-commit');
  assert.equal(p.git('log', '-1', '--format=%s'), 'work');
  const before = [p.head(), p.read(), p.git('write-tree')];
  const r = spawnSync(process.execPath, [join(dirname(stage), 'start.mjs')], { cwd: p.dir, encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /already committed/);
  assert.match(r.stdout, /Build stage 2/);
  assert.doesNotMatch(r.stdout, /Round\?/);
  assert.deepEqual([p.head(), p.read(), p.git('write-tree')], before);
  assert.equal(p.close(1).status, 2);
  assert.equal(p.head(), before[0]);
});

test('post-commit changes are reported without suggesting another commit', () => {
  const p = work();
  hook(p, 'post-commit', 'echo dirty > extra');
  const r = p.close(1);
  ok(r);
  assert.match(r.stdout, /committed .*\n[^]*extra/);
  assert.doesNotMatch(r.stdout, /nothing left uncommitted/);
});

test('standalone checks do not count as attempts to close a stage', () => {
  const p = work();
  p.write('broken', '');
  for (let i = 0; i < 2; i++) {
    const r = spawnSync(process.execPath, [join(dirname(stage), 'gate.mjs'), 'docs/plans/shop/01.md'], { cwd: p.dir });
    assert.equal(r.status, 1);
  }
  p.git('clean', '-f', '--', 'broken');
  ok(p.close(1));
});

test('a different task cannot take over a hold or remove its question', () => {
  const p = work();
  ok(p.run(['--hold', 'docs/plans/shop/01.md'], 'Round?'));
  const held = p.read();
  assert.equal(p.close(2).status, 2);
  assert.equal(p.run(['--hold', 'docs/plans/shop/02.md'], 'Second?').status, 2);
  assert.equal(p.read(), held);
  assert.equal(existsSync(join(p.dir, '.harness')), false);
});

for (const final of [false, true]) test('fixing the first task retains the ' + (final ? 'final' : 'intermediate') + ' review', () => {
  const gate = [{ name: 'src', run: 'true', paths: ['src'] }, { name: 'other', run: 'true', paths: ['other'] }];
  const p = work({ 'harness.json': JSON.stringify({ gate }),
    'docs/plans/shop/PLAN.md': final ? plan.split('| 3 |')[0] : plan });
  const base = p.head();
  ok(p.close(1));
  ok(p.close(2));
  const fix = p.close(1, ['user', 'revise units']);
  ok(fix);
  assert.ok(fix.stdout.includes(base + '..' + p.head()), fix.stdout);
  assert.match(p.read(), /waiting for review after stage 2/);
  assert.deepEqual(failures(p).filter(l => l.script === 'gate').at(-1).steps, ['src', 'other']);
  if (final) assert.match(p.read(), /finish the work/);
  else {
    assert.match(p.read(), /then build stage 3/);
    const approved = p.head();
    assert.ok(p.close(3).stdout.includes(approved + '..' + p.head()));
  }
});

test('a commit unseen by scope is included in the review from the previous checkpoint', () => {
  const p = work();
  const base = p.head();
  p.write('other', 'extra');
  p.git('add', '.');
  p.git('commit', '-qm', 'unexpected');
  assert.match(p.close(1).stdout, /WARNING/);
  const r = p.close(2);
  ok(r);
  assert.ok(r.stdout.includes(base + '..' + p.head()), r.stdout);
});

test('only the stage table is read, and a quoted task path keeps spaces and accents', () => {
  const name = 'docs/plans/shop/02 con á.md';
  const p = work({ 'docs/plans/shop/PLAN.md': plan.replace('02.md', '02 con á.md')
    + '\n## Recovery\n\n| How | When |\n|---|---|\n| Undo | Today |\n' });
  p.git('mv', 'docs/plans/shop/02.md', name);
  p.git('commit', '-qm', 'rename');
  const r = p.close(1);
  ok(r);
  assert.ok(r.stdout.includes(name));
  ok(p.run([name, 'stage 2']));
});

test('Git with short abbreviations and CRLF checkouts can read its own stage bases', () => {
  const p = work();
  p.git('config', 'core.abbrev', '6');
  p.git('config', 'core.autocrlf', 'true');
  p.write(PROGRESS, progress.replaceAll('\n', '\r\n'));
  ok(p.close(1));
  ok(p.close(2));
});

for (const [label, files, n] of [
  ['duplicate stage number', { 'docs/plans/shop/PLAN.md': plan.replace('| 2 |', '| 1 |') }, 1],
  ['missing task path', { 'docs/plans/shop/PLAN.md': plan.replace('02.md', '') }, 1],
  ['unreadable entry', { [PROGRESS]: progress.replace('- Nothing yet.', '- Stage 1: done') }, 2],
  ['unknown base', { [PROGRESS]: progress.replace('- Nothing yet.', '- Stage 1, Units: base `0000000`.') }, 2],
  ['out of order', {}, 2],
]) test(label + ' cannot silently change the review or next stage', () => {
  const p = work(files);
  const old = p.head();
  assert.equal(p.close(n).status, 2);
  assert.equal(p.head(), old);
  assert.equal(existsSync(join(p.dir, '.harness')), false);
});

test('a truncated log stops the close with a diagnostic before another check', () => {
  const p = work();
  p.write('.harness/log.jsonl', '{"script":"gate"');
  const r = p.close(1);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /log.jsonl.*1/);
  assert.doesNotMatch(r.stderr, /at JSON.parse/);
});

test('free text including answers, reasons and the commit subject is literal on stdin', () => {
  const p = work();
  p.write('broken', '');
  for (let i = 0; i < 2; i++) assert.equal(p.close(1).status, 1);
  p.git('clean', '-f', '--', 'broken');
  const r = p.run(['docs/plans/shop/01.md', '--notes'],
    'commit: Keep `printf hello`\nanswer: Try `printf again`\nreview user: Fix `units`\n');
  ok(r);
  assert.equal(p.git('log', '-1', '--format=%s'), 'Keep `printf hello`');
  assert.equal(failures(p).find(l => l.script === 'answer').reason, 'Try `printf again`');
  assert.equal(failures(p).at(-1).reason, 'Fix `units`');
});

test('each review line in the notes is logged, in order, once the stage is committed', () => {
  const p = work();
  ok(p.run(['docs/plans/shop/01.md', '--notes'],
    'commit: Read units\nreview main: the table overflowed\nreview user: use a fieldset\n'));
  assert.deepEqual(failures(p).filter(l => l.script === 'review').map(l => [l.by, l.reason]),
    [['main', 'the table overflowed'], ['user', 'use a fieldset']]);
});

test('trailers such as authorship go at the end of the commit message, not into the progress', () => {
  const p = work();
  ok(p.run(['docs/plans/shop/01.md', '--notes'], `commit: Read units
decision user: keep it

Co-Authored-By: Some One <one@example.com>
Signed-off-by: test <test@example.com>
`));
  assert.equal(p.git('log', '-1', '--format=%B'),
    'Read units\n\nCo-Authored-By: Some One <one@example.com>\nSigned-off-by: test <test@example.com>');
  assert.doesNotMatch(p.read(), /Co-Authored-By/);
});

test('a stage built again after the user rejected it starts its failed rounds from zero', () => {
  const p = work();
  const start = p.head();
  p.write('broken', '');
  assert.equal(p.close(1).status, 1);
  p.git('clean', '-f', '--', 'broken');
  ok(p.close(1));
  p.git('reset', '-q', '--hard', start);
  p.write('broken', '');
  const r = p.close(1);
  assert.equal(r.status, 1);
  assert.doesNotMatch(r.stdout, /two failed rounds/);
  assert.match(p.close(1).stdout, /two failed rounds/);
});

test('the gate does not pass the state of the close to the steps of the project', () => {
  const p = work({ 'harness.json': JSON.stringify({ gate: [{ name: 'env', run: 'test -z "${DELEGATE_CLOSE+x}"' }] }) });
  ok(p.close(1));
});
