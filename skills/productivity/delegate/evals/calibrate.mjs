// Run explicitly with node --test after installing acme-app's pinned dev dependencies.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
