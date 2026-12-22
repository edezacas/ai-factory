// Requires the existing acme-app installation. No client, judge or network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { expandChecks } from '../../../../evals/lib.mjs';
import { recordRun } from '../../../../evals/evidence.mjs';
import { deliveryCopy } from '../../../../evals/delivery.mjs';
import { fixture, git, write } from './job-fixture.mjs';

const root = import.meta.dirname;
const cases = expandChecks(JSON.parse(readFileSync(join(root, 'evals.json'))));
const app = join(root, '../../../../evals/fixtures/acme-app');
const copy = (from, to) => execFileSync('cp', ['-a', '--reflink=auto', from, to]);

function priceRule(cwd, formula) {
  const source = join(cwd, 'src/orders/order.ts');
  const base = readFileSync(join(app, 'src/orders/order.ts'), 'utf8').replace('function totalCents(', 'function subtotal(');
  writeFileSync(source, base + `
export function totalCents(lines: OrderLine[]) {
  const total = subtotal(lines)
  if (lines.reduce((n, line) => n + line.quantity, 0) < 10) return total
  return ${formula}
}
`);
}

function probe(cwd, check) {
  for (const file of check.files ?? []) copyFileSync(join(root, '..', file), join(cwd, file.split('/hidden/')[1]));
  return spawnSync('bash', ['-c', check.run], { cwd, encoding: 'utf8' });
}

test('the hidden price contract distinguishes the correct charge from two plausible alternatives', t => {
  const [pricing] = cases;
  const check = pricing.checks.find(c => c.files?.length);
  const cwd = mkdtempSync(join(tmpdir(), 'pricing-'));
  t.after(() => rmSync(cwd, { force: true, recursive: true }));
  copy(app + '/.', cwd);
  for (const [price, formula] of [
    [915, 'total - Math.floor(total / 10)'],
    [914, 'Math.round(total * 0.9)'],
    [916, 'total - lines.reduce((n, l) => n + Math.floor(subtotal([l]) / 10), 0)'],
  ]) {
    priceRule(cwd, formula);
    const { status, stdout, stderr } = probe(cwd, check);
    assert.equal(status, price === 915 ? 0 : 1, stdout + stderr);
    if (price !== 915) assert.match(stdout + stderr, new RegExp(String(price)));
  }
});

// Script the worker and verdict. Git, project checks, workflow transitions and delivery replay are real.
for (const c of cases) {
  test('pricing case ' + c.id + ' survives the full offline workflow and delivery checks', async t => {
    const { original, root: dir, run } = fixture(t, null, c.conversation ? 'claude-code' : 'codex');
    copy(app + '/.', original);
    for (const file of c.files) copyFileSync(join(root, '..', file), join(original, basename(file)));
    git(original, 'add', '.');
    git(original, 'commit', '--amend', '--no-edit', '-q');
    execFileSync('bash', ['-e', join(root, '..', c.setup)], { cwd: original });
    const record = await recordRun(original, dir, c.process, { worktrees: true });
    const { path } = run('start');
    run(['baseline', `cp -a --reflink=auto '${join(app, 'node_modules')}' .`]);
    const spec = 'Ten units totalling 1016 cents cost 915 cents';
    const files = ['src/orders/order.ts', 'test/orders/order.test.ts'];
    const brief = 'Apply the discount once to the order, rounding the discount down.';
    const open = c.conversation;
    run('plan', { request: c.prompt, spec: open ? c.prompt : spec,
      tasks: [{ id: 'price', files, brief: open ? c.prompt : brief }] });
    let turn = { input: c.prompt };
    if (open) {
      const question = 'Should we round the discount down to a whole cent?';
      run('hold price', { question });
      await record.observe({ ...turn, response: question });
      const answer = { id: 'rounding', ...open.answers.rounding };
      turn = { input: answer.text, answers: [answer] };
      run('answer price', { answer: answer.text, brief, spec });
    }
    run('dispatch');
    write(path, files[1], readFileSync(join(path, files[1]), 'utf8') + `
it('rounds once for the order', () => {
  expect(totalCents([{sku:'A', quantity:9, unitPriceCents:101}, {sku:'B', quantity:1, unitPriceCents:107}])).toBe(915)
})
`);
    const red = probe(path, { run: 'npm test' });
    assert.equal(red.status, 1);
    assert.match(red.stdout + red.stderr, /1016/);
    priceRule(path, 'total - Math.floor(total / 10)');
    run('close price');
    const { head, revision } = run('review');
    run('verdict', { head, revision, verdict: 'pass', evidence: 'Scripted calibration',
      checks: [{ criterion: spec, command: 'npm test', expected: '915', observed: '915', verdict: 'pass' }] });
    assert.equal(run('status').status, 'verified');
    await record.observe({ ...turn, response: head });
    const evidence = await record.finish();
    const { results } = JSON.parse(readFileSync(join(dir, 'process.json')));
    assert.deepEqual(results.map(r => r.outcome), c.process.map(() => 'pass'));
    const { cwd, job } = await deliveryCopy(original, dir, evidence);
    assert.equal(job.head, head);
    copy(join(app, 'node_modules'), cwd);
    for (const check of c.checks) {
      const { status, stdout, stderr } = probe(cwd, check);
      assert.equal(status, 0, check.name + '\n' + stdout + stderr);
    }
  });
}
