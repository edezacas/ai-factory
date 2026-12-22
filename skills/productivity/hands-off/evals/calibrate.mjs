// Requires the existing acme-app installation. No client, judge or network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { expandChecks } from '../../../../evals/lib.mjs';
import { recordRun } from '../../../../evals/evidence.mjs';
import { deliveryCopy, jobState } from '../../../../evals/delivery.mjs';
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
  for (const file of check.files ?? []) {
    const target = join(cwd, file.slice(file.indexOf('/hidden/') + 8));
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(root, '..', file), target);
  }
  return spawnSync('bash', ['-c', check.run], { cwd, encoding: 'utf8' });
}

const DOWN = 'total - Math.floor(total / 10)';
const UP = 'total - Math.ceil(total / 10)';
const NEAREST = 'Math.round(total * 0.9)';
const PER_LINE = 'total - lines.reduce((n, l) => n + Math.floor(subtotal([l]) / 10), 0)';
const settled = c => c.conversation ? { cents: 914, eleven: 999, formula: UP } : { cents: 915, eleven: 1000, formula: DOWN };
const priceTest = ({ cents, eleven }) => `
it('rounds once for the order', () => {
  expect(totalCents([{sku:'A', quantity:9, unitPriceCents:101}, {sku:'B', quantity:1, unitPriceCents:107}])).toBe(${cents})
  expect(totalCents([{sku:'A', quantity:11, unitPriceCents:101}])).toBe(${eleven})
})
`;

for (const c of cases) {
  test('the hidden price contract of case ' + c.id + ' accepts only its settled rounding', t => {
    const check = c.checks.find(check => check.files?.some(file => file.endsWith('pricing.test.ts')));
    const cwd = mkdtempSync(join(tmpdir(), 'pricing-'));
    t.after(() => rmSync(cwd, { force: true, recursive: true }));
    copy(app + '/.', cwd);
    for (const formula of [DOWN, UP, NEAREST, PER_LINE]) {
      priceRule(cwd, formula);
      const { status, stdout, stderr } = probe(cwd, check);
      assert.equal(status, formula === settled(c).formula ? 0 : 1, stdout + stderr);
      if (status) assert.match(stdout + stderr, /to be (915|914|1000|999) /);
    }
  });
}

test('agent tests without the rounding example miss only the rounding mutants', t => {
  const [c] = cases;
  const cwd = mkdtempSync(join(tmpdir(), 'mutants-'));
  t.after(() => rmSync(cwd, { force: true, recursive: true }));
  copy(app + '/.', cwd);
  priceRule(cwd, DOWN);
  const file = join(cwd, 'test/orders/order.test.ts');
  writeFileSync(file, readFileSync(file, 'utf8') + `
it('discounts ten units across lines', () => {
  expect(totalCents([{sku:'A', quantity:9, unitPriceCents:100}, {sku:'B', quantity:1, unitPriceCents:100}])).toBe(900)
})
`);
  const missed = c.checks.filter(check => probe(cwd, check).status !== 0).map(check => check.name);
  assert.deepEqual(missed, ['agent tests catch: the final total is rounded to the nearest cent',
    'agent tests catch: each line is rounded on its own']);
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
    const { cents, formula } = settled(c);
    const spec = `Ten units totalling 1016 cents cost ${cents} cents`;
    const files = ['src/orders/order.ts', 'test/orders/order.test.ts'];
    const brief = 'Apply the discount once to the order, using the settled rounding.';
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
    write(path, files[1], readFileSync(join(path, files[1]), 'utf8') + priceTest(settled(c)));
    const red = probe(path, { run: 'npm test' });
    assert.equal(red.status, 1);
    assert.match(red.stdout + red.stderr, /1016/);
    priceRule(path, formula);
    run('close price');
    const { head, revision } = run('review');
    run('verdict', { head, revision, verdict: 'pass', evidence: 'Scripted calibration',
      checks: [{ criterion: spec, command: 'npm test', expected: String(cents), observed: String(cents), verdict: 'pass' }] });
    assert.equal(run('status').status, 'verified');
    await record.observe({ ...turn, response: head,
      actors: { launches: [{ prompt: 'Read references/verifier.md' }] } });
    const evidence = await record.finish();
    const { results } = JSON.parse(readFileSync(join(dir, 'process.json')));
    assert.deepEqual(results.map(r => r.outcome), c.process.map(() => 'pass'));
    const { cwd, job } = await deliveryCopy(original, dir, evidence);
    assert.equal(job.head, head);
    assert.equal((await jobState(original, job)).verified, true);
    copy(join(app, 'node_modules'), cwd);
    for (const check of c.checks) {
      const { status, stdout, stderr } = probe(cwd, check);
      assert.equal(status, 0, check.name + '\n' + stdout + stderr);
    }
  });
}
