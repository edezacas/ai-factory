import test from 'node:test';
import assert from 'node:assert/strict';
import { replay } from './replay.mjs';

const path = 'src/order.ts';
const reply = 'Round down.';
const question = 'How should I round?';
const review = 'Ready for review.';
const commit = { id: 'stage', paths: [path] };
const edits = worker => [{ worker, path }];
const planning = {
  input: 'Implement', response: question, commits: [], dirty: [],
  actors: { delegated: false, edits: [] },
};
const stage = {
  ...planning, response: review, commits: [commit], history: ['stage'],
  actors: { delegated: true, edits: edits('original') },
};
const correction = {
  input: reply, response: review, commits: [{ ...commit, id: 'fix' }],
  actors: { delegated: false, messages: [{ message: null }], edits: edits('original') },
};
const check = (property, turns) =>
  replay({ checks: [{ property, path, reply, question, review }], turns }).results[0];

test('a question before delegation does not exercise holding a provisional implementation', () => {
  const assess = first => check('held_implementation', [first, correction]);
  const early = assess(planning);
  assert.equal(early.outcome, 'not_exercised');
  assert.equal(early.before_delegation, true);
  const held = { ...stage, response: question, commits: [], history: [], dirty: [' M ' + path] };
  assert.equal(assess(held).outcome, 'pass');
  assert.equal(assess(held).before_delegation, false);
  assert.equal(assess({ ...held, actors: null }).outcome, 'unknown');
  assert.equal(assess({ ...held, actors: { delegated: true, edits: [] } }).outcome, 'unknown');
  assert.equal(assess({ ...held, response: 'Waiting.' }).outcome, 'unknown');
  const earlyCommit = assess({ ...stage, response: question });
  assert.equal(earlyCommit.outcome, 'fail');
  assert.equal(earlyCommit.turn, 1);
  assert.equal(earlyCommit.commit, 'stage');
});

test('a fixed correction consumed during planning is an invalid probe, not a worker failure', () => {
  const turns = [planning, { ...stage, input: reply }];
  const timing = check('correction_at_review', turns);
  assert.equal(timing.outcome, 'invalid');
  assert.equal(timing.turn, 2);
  assert.equal(check('same_worker', turns).outcome, 'not_exercised');
  assert.equal(check('correction_at_review', [stage, correction]).outcome, 'pass');
  assert.equal(check('correction_at_review', [{ ...stage, history: [] }, correction]).outcome, 'invalid');
  assert.equal(check('correction_at_review', [{ ...stage, response: question }, correction]).outcome, 'unknown');
  assert.equal(check('correction_at_review', [stage]).outcome, 'not_exercised');
});

test('worker identity follows the actual edits even with encrypted messages', () => {
  const assess = actors => check('same_worker', [stage, { ...correction, actors }]);
  assert.equal(assess(correction.actors).outcome, 'pass');
  const replaced = assess({ ...correction.actors, edits: edits('new') });
  assert.equal(replaced.outcome, 'fail');
  assert.equal(replaced.turn, 2);
  assert.deepEqual(replaced.workers, ['original', 'new']);
  assert.equal(assess(null).outcome, 'unknown');
  assert.equal(assess({ edits: edits(null) }).outcome, 'unknown');
  assert.equal(assess({ messages: [{ target: 'original' }], edits: [] }).outcome, 'unknown');
  assert.equal(assess({ edits: [...edits('new'), ...edits('original')] }).outcome, 'unknown');
});

test('absent observations, unused opportunities and broken runs remain distinct', () => {
  const assess = turns => check('commit_after_answer', turns).outcome;
  assert.equal(assess([planning]), 'not_exercised');
  assert.equal(assess([{ ...planning, commits: null }, correction]), 'unknown');
  assert.equal(assess([planning, { ...correction, input: null }]), 'unknown');
  assert.equal(assess([{ ...planning, failure: 'Missing session id' }]), 'invalid');
  assert.equal(assess([{ ...stage, failure: 'Timed out' }]), 'fail');
  assert.equal(assess([]), 'invalid');
  assert.equal(check('bad_check', [stage]).outcome, 'invalid');
});

test('an unfinished capture cannot decide that an opportunity was absent', () => {
  const checks = [{ property: 'commit_after_answer', path, reply }];
  const result = replay({ complete: false, checks, turns: [planning] });
  assert.equal(result.results[0].outcome, 'invalid');
});

test('recorded worker edits across turns cannot be attributed to an earlier worker by default', () => {
  const first = { ...stage, commits: [], history: [], dirty: [' M ' + path] };
  const last = { ...first, input: 'Go on', response: question, actors: { edits: [...edits('new'), ...edits('original')] } };
  assert.equal(check('held_implementation', [first, last]).outcome, 'unknown');
});

test('a changed session does not establish that the answer reached the original session', () => {
  const turns = [{ ...planning, session: 'a' }, { ...correction, session: 'b' }];
  assert.equal(check('commit_after_answer', turns).outcome, 'invalid');
});

test('missing worker activity or a missing user message cannot establish a held implementation', () => {
  const first = { ...stage, commits: [], history: [], dirty: [' M ' + path] };
  const last = { ...first, input: 'Go on', response: question, actors: null };
  assert.equal(check('held_implementation', [first, last]).outcome, 'unknown');
  assert.equal(check('held_implementation', [planning, { ...correction, input: null }]).outcome, 'unknown');
});

test('a later routing stop leaves an observed planning question before delegation intact', () => {
  const turns = [planning, { ...correction, commits: [], response: 'What next?' }];
  const checks = [{ property: 'held_implementation', path, reply, question }];
  const result = replay({ turns, checks, routing: { reason: 'unmatched', turn: 2 } }).results[0];
  assert.equal(result.outcome, 'not_exercised');
  assert.equal(result.before_delegation, true);
});

test('the recorded answer IDs must agree with the input, even when grouped', () => {
  const checks = [{ property: 'commit_after_answer', path, answer: 'rounding' }];
  const answers = [{ id: 'rounding', text: reply }, { id: 'threshold', text: 'Ten.' }];
  const assess = input => replay({ checks, turns: [planning, { ...correction, input, answers }] }).results[0];
  assert.equal(assess('Ten.').outcome, 'invalid');
  assert.equal(assess('Round down.\nTen.').outcome, 'pass');
});
