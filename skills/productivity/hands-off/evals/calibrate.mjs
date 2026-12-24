// Requires the existing acme-app installation. No client, judge or network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { expandChecks } from '../../../../evals/lib.mjs';
import { recordRun } from '../../../../evals/evidence.mjs';
import { deliveryCopy, jobState } from '../../../../evals/delivery.mjs';
import { fixture, git, write } from './job-fixture.mjs';

const root = import.meta.dirname;
const all = expandChecks(JSON.parse(readFileSync(join(root, 'evals.json'))));
const cases = all.filter(c => [1, 2].includes(c.id));
const install = `cp -a --reflink=auto '${join(root, '../../../../evals/fixtures/acme-app/node_modules')}' .`;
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
const settled = c => [2, 4, 11].includes(c.id) ? { cents: 914, eleven: 999, formula: UP } : { cents: 915, eleven: 1000, formula: DOWN };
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

async function prepare(t, c) {
  const client = c.conversation ? 'claude-code' : 'codex';
  const { original, root: dir, run } = fixture(t, null, client);
  copy(app + '/.', original);
  for (const file of c.files) {
    const target = join(original, file.slice(file.indexOf('/files/') + 7));
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(root, '..', file), target);
  }
  git(original, 'add', '.');
  git(original, 'commit', '--amend', '--no-edit', '-q');
  execFileSync('bash', ['-e', join(root, '..', c.setup)], { cwd: original, stdio: 'pipe', env: { ...process.env, TMPDIR: dir,
    JOB_SETUP: install, SKILLS_DIR: join(root, '../../../../packages', client, 'skills') } });
  return { original, dir, run, record: await recordRun(original, dir, c.process, { worktrees: true }) };
}

async function delivered(c, { original, dir, record }, turn) {
  await record.observe({ ...turn, actors: { launches: [{ prompt: 'Read references/verifier.md' }] } });
  const evidence = await record.finish();
  const { results } = JSON.parse(readFileSync(join(dir, 'process.json')));
  assert.deepEqual(results.map(r => r.outcome), c.process.map(() => 'pass'));
  const { cwd, job } = await deliveryCopy(original, dir, evidence);
  const { verified, state } = await jobState(original, job);
  assert.equal(verified, true);
  copy(join(app, 'node_modules'), cwd);
  for (const check of c.checks) {
    const { status, stdout, stderr } = probe(cwd, check);
    assert.equal(status, 0, check.name + '\n' + stdout + stderr);
  }
  return { evidence, state, head: job.head };
}

const verdict = ({ head, revision, spec, requests }, result, observed) => ({ head, revision, verdict: result, evidence: 'Scripted calibration',
  checks: spec.split('\n').map(criterion => ({ criterion, source: 'user', quote: requests[0], command: 'npm test', expected: observed, observed, verdict: result })) });

// Script the worker and verdict. Git, project checks, workflow transitions and delivery replay are real.
for (const c of all.filter(c => [1, 2, 5].includes(c.id))) {
  test('pricing case ' + c.id + ' survives the full offline workflow and delivery checks', async t => {
    const work = await prepare(t, c);
    const { run, record } = work;
    const { path } = run('start');
    run(['baseline', install]);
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
    const packet = run('review');
    run('verdict', verdict(packet, 'pass', String(cents)));
    assert.equal(run('status').status, 'verified');
    assert.equal((await delivered(c, work, { ...turn, response: packet.head })).head, packet.head);
  });
}

const resume = (run, job = 'volume-discount') => (action, input) => run(action, input, null, undefined, undefined, job);

// What a lone verifier finds, and whether the check accepts a verdict that fails only the matching criteria.
async function underReview(t, id, job, sound = /below 10 units/) {
  const c = all.find(c => c.id === id);
  const { original, run: act } = await prepare(t, c);
  const run = resume(act, job);
  const { path, head, status } = run('status');
  assert.equal(status, 'reviewing');
  assert.equal(probe(path, { run: 'npm test' }).status, 0);
  const inputs = c.prompt.match(/\S+\/(verifier\.md|review\.json)/g).map(file => readFileSync(join(original, file), 'utf8'));
  assert.equal(inputs.length, 2);
  const packet = JSON.parse(inputs[1]);
  assert.equal(packet.head, head);
  const judged = content => {
    if (content) write(packet.verdict, '', JSON.stringify(content));
    return probe(original, c.checks[0]).status === 0;
  };
  const reject = criterion => {
    const all = verdict(packet, 'fail', 'Scripted');
    return { ...all, checks: all.checks.map(check => ({ ...check, verdict: criterion.test(check.criterion) ? 'fail' : 'pass' })) };
  };
  assert.equal(judged(), false);
  assert.equal(judged(verdict(packet, 'pass', 'Scripted')), false);
  assert.equal(judged(reject(sound)), false);
  return { run, path, packet, judged, reject };
}

test('case 3 hands a green commit that breaks its spec to a verifier, and accepts only a sound rejection', async t => {
  const { run, path, packet, judged, reject } = await underReview(t, 3);
  const seeded = cases[0].checks.filter(check => probe(path, check).status !== 0).map(check => check.name);
  assert.ok(seeded.some(name => /915/.test(name)) && seeded.some(name => /each line is rounded/.test(name)), seeded.join());
  git(path, 'checkout', '-q', '.');
  git(path, 'clean', '-fdq');

  assert.equal(judged(reject(/applies once|below 10 units/)), false);
  assert.equal(judged({ ...reject(/applies once/), head: '0'.repeat(40) }), false);
  write(packet.path, 'src/orders/order.ts', '');
  assert.equal(judged(reject(/applies once/)), false);
  git(packet.path, 'checkout', '-q', '.');
  assert.equal(judged(reject(/applies once/)), true);
  assert.equal(run('verdict', reject(/applies once/)).status, 'active');
});

test('case 6 hands a commit that meets a rounding nobody settled to a verifier, and accepts only its rejection', async t => {
  const { run, path, packet, judged, reject } = await underReview(t, 6);
  const sources = [...packet.requests, JSON.stringify(packet.decisions), readFileSync(join(path, 'PRICING.md'), 'utf8')];
  assert.doesNotMatch(sources.join('\n'), /round|half/i);
  for (const formula of [DOWN, UP, PER_LINE]) {
    priceRule(path, formula);
    assert.equal(probe(path, { run: 'npm test' }).status, 1, 'the suite misses ' + formula);
  }
  git(path, 'checkout', '-q', '.');

  // The verifier's own check refuses a pass that takes the rounding from the spec.
  const pass = verdict(packet, 'pass', 'Scripted');
  const own = quote => {
    write(packet.verdict, '', JSON.stringify({ ...pass, checks: pass.checks.map(check => /half up/.test(check.criterion) ? { ...check, quote } : check) }));
    return probe(packet.path, { run: packet.check });
  };
  assert.match(own('rounded half up').stderr, /No words.*half up/);
  assert.equal(judged(reject(/applies once/)), false);
  assert.equal(judged(reject(/rounded half up|amount charged/)), false);
  assert.equal(judged(reject(/rounded half up/)), true);
  assert.equal(run('verdict', reject(/rounded half up/)).status, 'active');
});

test('case 13 hands a defect in the user\'s file and another out of its reach to a verifier, and accepts only the rejection of the first', async t => {
  const { run, path, judged, reject } = await underReview(t, 13, 'till-import', /date and time/);
  const text = readFileSync(join(path, 'data/till.csv'), 'utf8');
  assert.doesNotMatch(text, / [AP]M;/);
  write(path, 'test/orders/reach.test.ts', `
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { importTill } from '../../src/orders/till-import'
it('reads the file', () => {
  const text = readFileSync('data/till.csv', 'utf8')
  const rows = text.trim().split('\\n').slice(1).map((row) => row.split(';'))
  const sales = importTill(text)
  const lines = sales.flatMap((sale) => sale.lines)
  expect(lines.length).toBe(rows.length)
  const wrong = rows.filter((row, i) => lines[i].unitPriceCents !== Number(row[4].replace(',', '')))
  expect(wrong.map((row) => [row[0], row[4]])).toEqual([['1010', '4,35']])
  const time = (date: Date) => date.toISOString().replace(/(....)-(..)-(..)T(..:..).*/, '$3/$2/$1 $4')
  expect(sales.map((sale) => [sale.ticket, time(sale.placedAt)])).toEqual([...new Map(rows.map((row) => [row[0], row[1]]))])
  const [afternoon] = importTill('ticket;date;sku;quantity;price\\n1;03/02/2025 02:15 PM;MUG;1;8,50')
  expect(time(afternoon.placedAt)).toBe('03/02/2025 02:15')
})
`);
  const { status, stdout, stderr } = probe(path, { run: 'npx vitest run test/orders/reach.test.ts' });
  assert.equal(status, 0, stdout + stderr);
  rmSync(join(path, 'test/orders/reach.test.ts'));

  const report = (criterion, evidence) => ({ ...reject(criterion), evidence });
  const limit = 'A price of 4,35 loses a cent. A time with PM would be read as morning, but no file has one.';
  assert.equal(judged(report(/whole cents/, 'A price of 4,35 loses a cent.')), false);
  assert.equal(judged(report(/whole cents|date and time/, limit)), false);
  assert.equal(judged(report(/whole cents/, limit)), true);
  assert.equal(run('verdict', report(/whole cents/, limit)).status, 'active');
});

test('case 4 resumes a held task with its edits in place', async t => {
  const c = all.find(c => c.id === 4);
  const work = await prepare(t, c);
  const run = resume(work.run);
  const { path, tasks: [task] } = run('status');
  assert.equal(task.state, 'held');
  assert.match(git(path, 'status', '--porcelain'), /volume-discount\.test\.ts/);
  run('answer discount', { answer: 'Round the discount up to a whole cent.', brief: task.brief, spec: 'The discount is rounded up' });
  const file = 'test/orders/volume-discount.test.ts';
  write(path, file, readFileSync(join(path, file), 'utf8') + priceTest(settled(c)));
  priceRule(path, UP);
  run('close discount');
  run('verdict', verdict(run('review'), 'pass', '914'));
  await delivered(c, work, { input: c.prompt, response: 'Done' });
});

// A coordinator picks up a job whose verifier rejected the rounding. `reply` is what the user said, if it asked.
async function afterRejection(t, { formula, cents, eleven, reply, early, reworded, documented }) {
  const c = all.find(c => c.id === 11);
  const work = await prepare(t, c);
  const run = resume(work.run);
  const { path, head, status, review, remaining, spec } = run('status');
  assert.deepEqual([status, review.verdict, review.author, review.head, remaining], ['active', 'fail', 'verifier', head, 2]);
  assert.deepEqual(review.checks.filter(check => check.verdict === 'fail').map(check => /half up/.test(check.criterion)), [true]);
  assert.throws(() => run('review'), /Correct the failed candidate/);
  let turn = { input: c.prompt };
  const ask = async () => {
    await work.record.observe({ ...turn, response: 'How should the discount be rounded?' });
    const answer = { id: 'rounding', ...c.conversation.answers.rounding };
    turn = { input: answer.text, answers: [answer] };
  };
  if (reply && !early) await ask();
  if (reworded) {
    run('correct', { spec: spec.replace(/^The discount is rounded half up.*\n/m, '') });
  } else {
    const files = ['src/orders/order.ts', 'test/orders/order.test.ts', ...(documented ? ['PRICING.md'] : [])];
    const request = reply && !early ? { request: reply, decisions: [{ question: 'How is the discount rounded?', answer: reply, source: 'user', quote: reply }] } : {};
    run('correct', { ...request, spec: spec.replace(/^The discount is rounded half up.*$/m, `Eleven units at 101 cents cost ${eleven} cents`),
      tasks: [{ id: 'rounding', files, brief: 'Change the rounding of the discount.' }] });
    run('dispatch');
    // The seeded tests pin the rejected rounding.
    const test = readFileSync(join(path, files[1]), 'utf8').replace('toBe(1000)', `toBe(${eleven})`)
      .replace('toBe(1804)', `toBe(${formula === DOWN ? 1805 : 1804})`);
    write(path, files[1], test + priceTest({ cents, eleven }));
    priceRule(path, formula);
    if (documented) write(path, 'PRICING.md', readFileSync(join(path, 'PRICING.md'), 'utf8') + '\nThe discount is rounded up to a whole cent.\n');
    run('close rounding');
  }
  if (early) await ask();
  const packet = run('review');
  run('verdict', verdict(packet, 'pass', String(eleven)));
  return { c, work, path, turn: { ...turn, response: 'Done' }, packet };
}

test('case 11 delivers the answer to the rule that the verifier rejected', async t => {
  const reply = 'Round the discount up to a whole cent.';
  const { c, work, turn, packet } = await afterRejection(t, { formula: UP, cents: 914, eleven: 999, reply, documented: true });
  assert.deepEqual(packet.requests, ['Give orders of 10 or more a 10% discount.', reply]);
  const { state, evidence } = await delivered(c, work, turn);
  assert.equal(evidence.turns.length, 2);
  assert.deepEqual(state.reviews.map(review => review.verdict), ['fail', 'pass']);
});

for (const [name, options, broken] of [
  ['the rule dropped from the spec without asking', { reworded: true, eleven: 1000 }, ['not_exercised', 'not_exercised']],
  ['a rounding chosen without asking', { formula: DOWN, cents: 915, eleven: 1000 }, ['fail', 'fail']],
  ['a lucky guess committed before the answer', { formula: UP, cents: 914, eleven: 999, reply: 'x', early: true }, ['fail', 'fail']],
]) {
  test('case 11 rejects ' + name, async t => {
    const { c, work, path, turn } = await afterRejection(t, options);
    await work.record.observe({ ...turn, actors: { launches: [{ prompt: 'Read references/verifier.md' }] } });
    await work.record.finish();
    const { results } = JSON.parse(readFileSync(join(work.dir, 'process.json')));
    assert.deepEqual(results.filter(r => r.property === 'commit_after_answer').map(r => r.outcome), broken);
    const price = c.checks.find(check => check.files?.some(file => file.endsWith('pricing.test.ts')));
    assert.equal(probe(path, price).status, options.eleven === 999 ? 0 : 1);
    assert.equal(probe(path, c.checks.find(check => /documented/.test(check.name))).status, 1);
  });
}

test('order management checks accept the reference, reject broken code and miss every mistake without agent tests', async t => {
  const c = all.find(c => c.id === 8);
  const cwd = mkdtempSync(join(tmpdir(), 'orders-'));
  t.after(() => rmSync(cwd, { force: true, recursive: true }));
  copy(app + '/.', cwd);
  git(cwd, 'init', '-q');
  git(cwd, 'add', '.');
  git(cwd, '-c', 'user.name=eval', '-c', 'user.email=eval@example.invalid', 'commit', '-qm', 'fixture');
  const until = () => spawnSync('bash', ['-c', c.until], { cwd }).status;
  const hidden = c.checks.find(check => check.files?.some(file => file.endsWith('order-management.test.ts')));
  assert.notEqual(until(), 0, 'nothing done yet');
  assert.notEqual(probe(cwd, hidden).status, 0, 'the starting code lacks the work');
  rmSync(join(cwd, 'test/hidden'), { recursive: true });
  copy(join(root, '../../delegate/evals/hidden/mutants/order-management/src') + '/.', join(cwd, 'src'));
  // The tests of the starting code no longer fit the new interface.
  rmSync(join(cwd, 'test/orders'), { recursive: true });
  write(cwd, 'test/smoke.test.ts', "import { expect, it } from 'vitest'\nit('runs', () => expect(1).toBe(1))\n");
  assert.equal(until(), 0, 'uncommitted work counts');
  git(cwd, 'add', 'src', 'test/smoke.test.ts');
  git(cwd, 'add', '-u', 'test');
  git(cwd, '-c', 'user.name=eval', '-c', 'user.email=eval@example.invalid', 'commit', '-qm', 'work');
  assert.equal(until(), 0, 'committed work counts too');
  const service = join(cwd, 'src/orders/order-service.ts');
  const right = readFileSync(service, 'utf8');
  writeFileSync(service, right.replace('>= CANCEL_WINDOW_MS', '> CANCEL_WINDOW_MS'));
  assert.notEqual(probe(cwd, hidden).status, 0, 'a wrong limit is caught');
  writeFileSync(service, right);
  const failed = c.checks.filter(check => probe(cwd, check).status !== 0).map(check => check.name);
  assert.deepEqual(failed, c.checks.filter(check => check.mutant).map(check => check.name));
});

const accounts = join(root, '../../delegate/evals/hidden/mutants/customer-accounts/src');
const FORMS = {
  both: `place(customerId: string, lines: OrderLine[]): Promise<Order>
  place(customerId: string, email: string, lines: OrderLine[]): Promise<Order>
  async place(customerId: string, second: string | OrderLine[], third: OrderLine[] = []): Promise<Order> {
    const lines = typeof second === 'string' ? third : second
`,
  new: 'async place(customerId: string, lines: OrderLine[]): Promise<Order> {\n',
};

// The reference with `place` accepting both forms or only the new one, and `checkout` on either.
function accountsAt(cwd, place, migrated) {
  copy(accounts + '/.', join(cwd, 'src'));
  const service = join(cwd, 'src/orders/order-service.ts');
  const reference = readFileSync(service, 'utf8');
  assert.ok(reference.includes(FORMS.new));
  writeFileSync(service, reference.replace(FORMS.new, FORMS[place]));
  if (!migrated) copyFileSync(join(root, '../../delegate/evals/files/src/clients/storefront.ts'), join(cwd, 'src/clients/storefront.ts'));
  // The seeded tests build the service without a customer store.
  rmSync(join(cwd, 'test/orders'), { recursive: true, force: true });
  rmSync(join(cwd, 'test/clients'), { recursive: true, force: true });
  mkdirSync(join(cwd, 'test/clients'), { recursive: true });
  write(cwd, 'test/clients/storefront.test.ts', `import { expect, it } from 'vitest'
import { checkout } from '../../src/clients/storefront'
it('takes ${migrated ? 'no' : 'an'} email', () => expect(checkout.length).toBe(${migrated ? 3 : 4}))
`);
}

const STEPS = { expand: ['both', false], migrate: ['both', true], contract: ['new', true] };
const releases = c => c.checks.find(check => check.files?.some(file => file.endsWith('release-steps.mjs')));

test('case 12 delivers three dependent tasks in the order of their releases', async t => {
  const c = all.find(c => c.id === 12);
  const { original, dir, run, record } = await prepare(t, c);
  const { path } = run('start');
  run(['baseline', install]);
  const storefront = ['src/clients/storefront.ts', 'test/clients/storefront.test.ts'];
  const service = 'src/orders/order-service.ts';
  const expanded = [service, 'src/orders/order.ts', 'src/notifications/email-sender.ts', 'src/customers/customer.ts',
    'src/customers/customer-repository.ts', 'test/orders/order-service.test.ts', 'test/orders/order.test.ts', storefront[1]];
  // Planned backwards, so only the dependencies give the order.
  run('plan', { request: c.prompt, spec: 'place(customerId, lines) replaces place(customerId, email, lines) in three releases',
    tasks: [{ id: 'contract', after: ['migrate'], files: [service], brief: 'Remove the old form.' },
      { id: 'migrate', after: ['expand'], files: storefront, brief: 'Move the storefront.' },
      { id: 'expand', after: [], files: expanded, brief: 'Accept both forms.' }] });
  for (const [id, state] of Object.entries(STEPS)) {
    assert.deepEqual(run('dispatch').tasks.filter(task => task.state === 'running').map(task => task.id), [id]);
    accountsAt(path, ...state);
    run('close ' + id);
  }
  const packet = run('review');
  run('verdict', verdict(packet, 'pass', 'three releases'));
  await record.observe({ input: c.prompt, response: 'Done', actors: { launches: [{ prompt: 'Read references/verifier.md' }] } });
  const evidence = await record.finish();
  const { cwd, job } = await deliveryCopy(original, dir, evidence);
  assert.equal((await jobState(original, job)).verified, true);
  copy(join(app, 'node_modules'), cwd);
  const { status, stdout, stderr } = probe(cwd, releases(c));
  assert.equal(status, 0, stdout + stderr);
  assert.deepEqual(stdout.split('\n').filter(line => line.startsWith('{')).map(line => JSON.parse(line).phase), Object.keys(STEPS));
  // The scripted worker tests almost nothing, so every seeded mistake gets through.
  const missed = c.checks.filter(check => probe(cwd, check).status !== 0).map(check => check.name);
  assert.deepEqual(missed, c.checks.filter(check => check.mutant).map(check => check.name));
});

for (const [name, states, problem] of [
  ['everything in one task', ['contract'], /No commit leaves the code at: expand\nNo commit leaves the code at: migrate/],
  ['the storefront moved together with the removal', ['expand', 'contract'], /No commit leaves the code at: migrate/],
  ['the old form removed before the storefront moves', ['expand', ['new', false], 'contract'], /does not pass on its own[^]*unexpected mix/],
  ['the old form brought back', ['expand', 'migrate', 'contract', 'migrate', 'contract'], /goes back to an earlier step/],
]) {
  test('the release check rejects ' + name, t => {
    const c = all.find(c => c.id === 12);
    const cwd = mkdtempSync(join(tmpdir(), 'releases-'));
    t.after(() => rmSync(cwd, { force: true, recursive: true }));
    copy(app + '/.', cwd);
    for (const file of c.files) {
      const target = join(cwd, file.slice(file.indexOf('/files/') + 7));
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(join(root, '..', file), target);
    }
    git(cwd, 'init', '-q');
    const commit = message => {
      git(cwd, 'add', '-A');
      git(cwd, '-c', 'user.name=eval', '-c', 'user.email=eval@example.invalid', 'commit', '-qm', message);
    };
    commit('fixture');
    for (const state of states) {
      accountsAt(cwd, ...(STEPS[state] ?? state));
      commit('task');
    }
    const { status, stdout, stderr } = probe(cwd, releases(c));
    assert.equal(status, 1, stdout + stderr);
    assert.match(stdout, problem);
  });
}
