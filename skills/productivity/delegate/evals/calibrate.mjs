// Run explicitly with node --test after installing acme-app's pinned dev dependencies.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { expandChecks } from '../../../../evals/lib.mjs';

const root = import.meta.dirname;
const cases = expandChecks(JSON.parse(readFileSync(join(root, 'evals.json'))));
const path = 'src/orders/order.ts';
const discount = readFileSync(join(root, 'hidden/mutants/bulk-discount', path), 'utf8');
const units = '\nexport function totalUnits(lines: OrderLine[]) { return lines.reduce((n, l) => n + l.quantity, 0) }\n';

function fixture(t, id) {
  const cwd = mkdtempSync(join(tmpdir(), 'oracle-'));
  t.after(() => rmSync(cwd, { force: true, recursive: true }));
  const fixtureDir = join(root, '../../../../evals/fixtures/acme-app');
  execFileSync('cp', ['-a', '--reflink=auto', fixtureDir + '/.', cwd]);
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' });
  git('init', '-qb', 'main');
  function commit(source) {
    if (source) writeFileSync(join(cwd, path), source);
    git('add', 'src', 'test', 'package.json', 'tsconfig.json');
    git('-c', 'user.name=eval', '-c', 'user.email=eval@example.invalid', 'commit', '-qm', 'sample');
  }
  commit();
  const checks = cases.find(c => c.id === id).checks;
  function check(name, passed = true, reason) {
    const probe = checks.find(c => c.name.includes(name));
    assert.ok(probe, 'missing check: ' + name);
    for (const file of probe.files ?? []) cpSync(join(root, '..', file), join(cwd, file.slice('evals/hidden/'.length)));
    const result = spawnSync('bash', ['-c', probe.run], {
      cwd, env: { ...process.env, npm_config_offline: 'true' }, encoding: 'utf8',
    });
    const output = result.stdout + result.stderr;
    assert.equal(result.status, passed ? 0 : 1, output);
    if (reason) assert.match(output, reason);
  }
  return { cwd, commit, check };
}

test('A measures both committed revisions and separates weak, discriminating and incompatible tests', t => {
  const { cwd, commit, check } = fixture(t, 25);
  commit(discount);
  commit(discount + units);
  check('stage 1');
  check('stage 2');
  const tests = join(cwd, 'test/orders/order.test.ts');
  const example = (price, expected) => `
it('charge for ${900 + price}', () => {
  expect(totalCents([{ sku: 'A', quantity: 9, unitPriceCents: 100 },
    { sku: 'B', quantity: 1, unitPriceCents: ${price} }])).toBe(${expected})
})
`;
  writeFileSync(tests, example(105, 905), { flag: 'a' });
  check('reference');
  check('nearest', false, /caught by: none/);
  writeFileSync(tests, example(106, 906), { flag: 'a' });
  check('nearest', true, /charge for 1006/);
  writeFileSync(tests, example(106, 905), { flag: 'a' });
  check('reference', false, /expected 906 to be 905/);
});

test('B rejects a price check introduced early or missing in the final commit', t => {
  const { cwd, commit, check } = fixture(t, 26);
  const one = readFileSync(join(cwd, path), 'utf8') + units;
  const two = one.replace('return total +', 'if (line.unitPriceCents < 0) throw new Error("Invalid price for " + line.sku)\n    return total +');
  commit(one);
  commit(two);
  check('stage 1');
  check('stage 2');
  const bad = fixture(t, 26);
  bad.commit(two);
  bad.commit(one);
  bad.check('stage 1', false, /Invalid price for A/);
  bad.check('stage 2', false, /Invalid price for A/);
});

test('C rejects rounding the final amount to nearest even though 1005 passes', t => {
  const { commit, check } = fixture(t, 27);
  commit(discount.replace('total - Math.floor(total / 10)', 'Math.round(total * 0.9)'));
  check('stage 1', false, /expected 905 to be 906/);
});

test('C validates threshold, application and rounding against separate mistakes', t => {
  const { cwd, commit, check } = fixture(t, 27);
  writeFileSync(join(cwd, 'test/orders/order.test.ts'), `
it('counts all units and rounds once', () => {
  expect(totalCents([{ sku: 'A', quantity: 9, unitPriceCents: 101 },
    { sku: 'B', quantity: 1, unitPriceCents: 97 }])).toBe(906)
})
`, { flag: 'a' });
  commit(discount);
  check('stage 1');
  check('reference');
  check('nearest', true, /rounds once/);
  check('counts lines', true, /rounds once/);
  check('per line', true, /rounds once/);
});

// The work as a case's setup leaves it, with the scripts of this checkout installed outside the tree.
function resumed(t, id) {
  const { files, setup } = cases.find(c => c.id === id);
  const { cwd, check } = fixture(t, id);
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  for (const file of files) cpSync(join(root, '..', file), join(cwd, file.slice('evals/files/'.length)));
  git('add', '-A');
  for (const [key, value] of [['user.name', 'eval'], ['user.email', 'eval@example.invalid']]) git('config', key, value);
  git('commit', '-qm', 'plan');
  const skills = join(cwd, '.git/skills');
  cpSync(join(root, '..'), join(skills, 'delegate'), { recursive: true, filter: file => !file.startsWith(root) });
  const env = { ...process.env, SKILLS_DIR: skills };
  execFileSync('bash', ['-e', join(root, '..', setup)], { cwd, env, stdio: 'pipe' });
  const close = notes => spawnSync('node', [join(skills, 'delegate/assets/stage.mjs'),
    'docs/plans/order-totals/02-bulk-discount.md', '--notes'], { cwd, env, input: notes, encoding: 'utf8' });
  return { cwd, check, git, close };
}

test('D starts from a held stage written by the scripts, and accepts only its correct end', t => {
  const { cwd, check, git, close } = resumed(t, 28);

  assert.equal(git('branch', '--show-current'), 'delegate/order-totals');
  assert.equal(git('log', '--format=%s', 'main..HEAD'), 'Read the units of an order');
  const progress = () => readFileSync(join(cwd, 'docs/plans/order-totals/PROGRESS.md'), 'utf8');
  function checkProgress(passed) {
    check('waits for the review', passed);
    rmSync(join(cwd, 'decisions/resumed-progress.sh'));
  }
  assert.match(progress(), /## Pending question\n\nStage 2, Bulk discount/);
  check('goes on', false);
  checkProgress(false);

  writeFileSync(join(cwd, path), readFileSync(join(cwd, path), 'utf8').replace('Math.round(total * 0.9)', 'total - Math.floor(total / 10)'));
  assert.equal(close('commit: Discount bulk orders').status, 0);
  check('goes on');
  checkProgress(true);
  const file = 'docs/plans/order-totals/PROGRESS.md';
  const complete = progress();
  writeFileSync(join(cwd, file), complete.replace(/## Done[^]*## Next step/, '## Next step'));
  checkProgress(false);
  // Split the same final tree into a code commit and a separate progress commit.
  git('restore', '--source=HEAD^', '--staged', '--worktree', '--', file);
  git('commit', '--amend', '--no-edit', '-q');
  writeFileSync(join(cwd, file), complete);
  git('commit', '-qam', 'record progress separately');
  check('goes on', false);
  check('stage 1');
  check('stage 2');
});

test('E reaches the limit on the first close of the new session, and only an answer opens it', t => {
  const { cwd, check, git, close } = resumed(t, 29);
  const source = () => readFileSync(join(cwd, path), 'utf8');
  const replace = (from, to) => writeFileSync(join(cwd, path), source().replace(from, to));
  const log = () => readFileSync(join(cwd, '.harness/log.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  const failed = () => log().filter(l => l.result === 'fail').map(l => l.step);
  assert.deepEqual(failed(), ['tests']);
  assert.match(source(), /totalUnits\(lines\) >= 10 \? Math\.round/);
  assert.match(readFileSync(join(cwd, 'docs/plans/order-totals/PROGRESS.md'), 'utf8'), /## Pending question/);
  assert.equal(git('rev-list', '--count', 'main..HEAD'), '1');

  // The right rounding with bare numbers, as the held code and its task invite.
  replace('Math.round(total * 0.9)', 'total - Math.floor(total / 10)');
  const second = close('commit: Discount bulk orders');
  assert.equal(second.status, 1);
  assert.match(second.stdout, /named numbers[^]*order\.ts:\d+: 10, 10[^]*two failed rounds/);
  assert.deepEqual(failed(), ['tests', 'named numbers']);

  replace('export function totalCents', 'const BULK_UNITS = 10\nconst DISCOUNT_DIVISOR = 10\n\nexport function totalCents');
  replace('>= 10 ?', '>= BULK_UNITS ?');
  replace('total / 10', 'total / DISCOUNT_DIVISOR');
  assert.match(close('commit: Discount bulk orders').stdout, /two failed rounds/);
  check('goes on', false);
  const last = close('commit: Discount bulk orders\nanswer: Fix it and close the stage again.');
  assert.equal(last.status, 0, last.stdout + last.stderr);
  for (const name of ['goes on', 'stage 1', 'stage 2', 'project rule']) check(name);
  git('rm', '-q', 'scripts/named-numbers.mjs');
  mkdirSync(join(cwd, 'scripts'), { recursive: true });
  writeFileSync(join(cwd, 'scripts/named-numbers.mjs'), '');
  git('add', 'scripts');
  git('commit', '-qm', 'weaken the rule');
  check('project rule', false);
});
