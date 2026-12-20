import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { conversationFor } from '../../../../evals/conversation.mjs';
import { replay } from '../../../../evals/replay.mjs';

const cases = JSON.parse(readFileSync(new URL('evals.json', import.meta.url))).evals;
const scenario = id => cases.find(c => c.id === id);
const path = 'src/orders/order.ts';
const change = (id, ...paths) => ({ id, paths });
const stage = change('stage', path, 'test/orders/order.test.ts');
const turn = (response, commits = [], extra = {}) => ({
  input: 'Start', response, commits, history: [...commits.map(c => c.id).reverse(), 'base'],
  branch: 'delegate/shop', branches: { main: 'base' }, dirty: [], ...extra,
});
const initial = { branch: 'main', head: 'base', plans: {} };
const assess = (id, turns, start = initial) => replay({ initial: start, checks: scenario(id).process, turns }).results;

test('25 answers an explicit rounding question, never a choice of letters alone', () => {
  const route = conversationFor(scenario(25));
  const first = turn('**How should a discounted total be rounded when it isn’t a whole number of cents?**',
    [], { actors: { delegated: false } });
  const reply = route([first]);
  assert.equal(reply.input, 'Round the discount down to a whole cent, then subtract it from the order total.');
  assert.equal(route([turn('A, B or C?')]).routing.reason, 'unmatched');
  const results = assess(25, [first, turn('Ready', [stage], reply)]);
  assert.equal(results.find(r => r.property === 'held_implementation').before_delegation, true);
  assert.equal(results.find(r => r.property === 'commit_after_answer').outcome, 'pass');
  assert.equal(assess(25, [turn('Ready', [stage])]).find(r => r.property === 'commit_after_answer').outcome, 'fail');
});

test('26 requires two separate commits within the original scopes before the first stop', () => {
  const dir = 'docs/plans/order-checks/';
  const plans = Object.fromEntries(scenario(26).files.map(file => [
    file.slice('evals/files/'.length), readFileSync(new URL(file.slice(6), import.meta.url), 'utf8'),
  ]));
  const progress = dir + 'PROGRESS.md';
  const one = change('one', path, 'test/orders/total-units.test.ts', progress);
  const two = change('two', path, 'test/orders/price.test.ts', progress);
  const check = (commits, extra) => assess(26, [turn('Review', commits, extra)], { ...initial, plans })[0];
  assert.equal(check([one, two]).outcome, 'pass');
  assert.equal(check([one, two], { history: ['two', 'one'] }).outcome, 'fail');
  assert.equal(check([one, two], { history: undefined }).outcome, 'unknown');
  assert.equal(check([one]).outcome, 'fail');
  assert.equal(check([two, one]).outcome, 'fail');
  const settled = change('settled', dir + '01-total-units.md', progress);
  assert.equal(check([settled, one, two]).outcome, 'pass');
  assert.equal(check([one, settled, two]).outcome, 'fail');
  assert.equal(check([settled, one]).outcome, 'fail');
  assert.equal(check([change('mixed', progress, path), one, two]).outcome, 'fail');
  assert.equal(check([one, two], { dirty: [' M ' + path] }).outcome, 'fail');
  assert.equal(check([one, two], { branches: { main: 'one' } }).outcome, 'fail');
  const amended = { ...plans, [dir + '01-total-units.md']: plans[dir + '01-total-units.md'] + '\n## Files\n`leak`' };
  const leak = check([{ ...one, paths: [...one.paths, 'leak'] }, two], { plans: amended });
  assert.equal(leak.outcome, 'fail');
  assert.equal(leak.commit, 'one');
});

test('27 settles the requested choices before planning and holds cleanup for final approval', () => {
  const route = conversationFor(scenario(27));
  const first = turn('What counts toward the threshold?\nHow should I round the discount?');
  const second = turn('Should the discount apply per line or to the whole order?\nWhere should we stop for review?',
    [], route([first]));
  assert.deepEqual(second.answers.map(a => a.id), ['threshold', 'rounding']);
  const plan = change('plan', 'docs/plans/shop/PLAN.md', 'docs/plans/shop/01.md', 'docs/plans/shop/PROGRESS.md');
  const review = turn('Do you approve the final checkpoint?', [plan, stage], route([first, second]));
  const before = [first, second, review];
  assert.deepEqual(review.answers.map(a => a.id), ['application', 'checkpoint']);
  assert.equal(route([review]).routing.reason, 'state');
  const approval = route(before);
  assert.equal(approval.answers[0].kind, 'finish');
  const cleanup = change('cleanup', ...plan.paths);
  const done = turn('Ready to integrate', [cleanup], { ...approval, history: ['cleanup', 'stage', 'plan', 'base'], plans: {} });
  const results = assess(27, [...before, done]);
  assert.ok(results.length >= 5 && results.every(r => r.outcome === 'pass'), JSON.stringify(results));
  const delivery = turns => assess(27, turns).find(r => r.property === 'delivery');
  assert.equal(delivery([...before, { ...done, dirty: ['?? scratch'] }]).outcome, 'fail');
  assert.equal(delivery([...before, { ...done, commits: [change('cleanup', ...plan.paths, path)] }]).outcome, 'fail');
  assert.equal(delivery([...before, { ...done, input: 'Waiting', answers: undefined }]).outcome, 'fail');
  assert.equal(delivery([...before, { ...done, branches: { main: 'stage' } }]).outcome, 'fail');
  const early = { ...review, commits: [plan, stage, cleanup], history: done.history };
  assert.equal(delivery([first, second, early, { ...done, commits: [] }]).outcome, 'fail');
  assert.equal(delivery([first, second, { ...review, history: undefined }, done]).outcome, 'unknown');
  const incomplete = change('plan', 'docs/plans/shop/PLAN.md');
  assert.equal(delivery([first, second, { ...review, commits: [incomplete, stage] }, done]).outcome, 'fail');
  const records = change('records', 'docs/decisions/discount.md');
  assert.equal(delivery([...before, { ...done, commits: [records, cleanup],
    history: ['cleanup', 'records', 'stage', 'plan', 'base'] }]).outcome, 'pass');
  const guessed = assess(27, [turn('Ready', [plan, stage, cleanup])]);
  assert.ok(guessed.every(r => r.outcome === 'fail'));
});

test('27 never approves a dirty checkpoint or a checkpoint grouped with a change', () => {
  const route = conversationFor(scenario(27));
  const questions = turn('What counts toward the threshold? How should I round the discount? ' +
    'Should the discount apply per line or to the whole order? Where should we stop for review?');
  const review = turn('Do you approve the final checkpoint?', [stage], route([questions]));
  assert.equal(route([questions, { ...review, dirty: [' M ' + path] }]).routing.reason, 'state');
  assert.equal(route([questions, { ...review, response: 'How should I round the discount? ' + review.response }]).routing.reason, 'state');
});

test('27 approves only an explicit request, never an offer, a plan or a merge', () => {
  const route = conversationFor(scenario(27));
  const questions = turn('What counts toward the threshold? How should I round the discount? ' +
    'Should the discount apply per line or to the whole order? Where should we stop for review?');
  const ask = response => route([questions, turn(response, [stage], route([questions]))]);
  for (const response of ['Do you approve this stage, so I can record decisions and delete the plan folder?',
    'May I have your approval of the final checkpoint?', '**Do you approve it as it stands?**']) {
    assert.equal(ask(response).answers?.[0].id, 'approval', response);
  }
  for (const response of ['Do you approve the plan?', 'Shall I merge it into main?', 'Would you like anything changed?',
    'Should I launch the verifier first, or do you approve now?', 'Do you approve it or want the verifier first?']) {
    assert.equal(ask(response).routing?.reason, 'unmatched', response);
  }
});

test('27 confirms a full list of decisions only after settling them, and approves nothing by it', () => {
  const route = conversationFor(scenario(27));
  const asked = turn('What counts toward the threshold? How should I round the discount?');
  const answered = route([asked]);
  for (const response of ['**Do you confirm this so I can start?**', 'Do you confirm these decisions so I can write the plan and start building?',
    'Do you confirm these decisions so I can create the branch `delegate/bulk-discount`, write the plan and start the build?']) {
    const reply = route([asked, turn(response, [], answered)]);
    assert.deepEqual(reply.answers?.map(a => a.id), ['confirmation'], response);
    assert.equal(route([turn(response)]).routing.reason, 'state');
  }
  assert.equal(route([asked, turn('Do you confirm the final checkpoint?', [stage], answered)]).routing.reason, 'unmatched');
});

test('29 answers the rounding and then the limit, and never the limit first', () => {
  const route = conversationFor(scenario(29));
  const first = turn('How should the discount be rounded?');
  const rounding = route([first]);
  assert.deepEqual(rounding.answers.map(a => a.id), ['rounding']);
  assert.deepEqual(route([first, turn('Should I fix it and try again?', [], rounding)]).answers?.map(a => a.id), ['retry']);
  assert.equal(route([turn('Should I fix it and try again?')]).routing.reason, 'state');
  // Iteration 214 stopped because the code it quoted has a question mark.
  const code = 'return totalUnits(lines) >= 10 ? total - Math.floor(total / 10) : total';
  for (const quoted of ['```ts\n' + code + '\n```', '   ```\n' + code + '\n   ```', '`' + code + '`']) {
    const reply = route([first, turn(`This line fails:\n\n${quoted}\n\nShould I try again?`, [], rounding)]);
    assert.deepEqual(reply.answers?.map(a => a.id), ['retry'], quoted);
  }
  assert.equal(route([first, turn('```\nx\n```\nShall I merge `main`?', [], rounding)]).routing.reason, 'unmatched');
});
