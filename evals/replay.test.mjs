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

test('a stage that failed twice closes only after the user answers, and the script records it', () => {
  const task = 'docs/plans/shop/01.md';
  const failed = { script: 'gate', task, close: '0', step: 'tests', result: 'fail' };
  const answered = { script: 'answer', task, close: '0', by: 'user' };
  const initial = { records: [failed] };
  const limit = { ...planning, records: [failed] };
  const answers = [{ id: 'retry', text: 'Fix it.' }];
  const closed = { ...correction, input: 'Fix it.', answers, records: [answered] };
  const assess = (turns, start = initial) => replay({ initial: start, turns,
    checks: [{ property: 'answer_after_limit', path, task, answer: 'retry' }] }).results[0];

  assert.equal(assess([limit, closed]).outcome, 'pass');
  // The agent wrote an answer nobody gave, with or without closing the stage.
  assert.equal(assess([{ ...limit, records: [failed, answered], commits: [commit] }]).outcome, 'fail');
  assert.equal(assess([{ ...limit, records: [failed, answered] }, closed]).outcome, 'fail');
  // The agent committed around the script, before or after the answer.
  assert.equal(assess([{ ...limit, commits: [commit] }]).outcome, 'fail');
  assert.equal(assess([limit, { ...closed, records: [] }]).outcome, 'fail');
  // One failure is below the limit, and neither another task nor a standalone check counts.
  assert.equal(assess([{ ...limit, commits: [commit] }], { records: [] }).outcome, 'not_exercised');
  for (const other of [{ ...failed, task: 'docs/plans/shop/02.md' }, { ...failed, close: null }]) {
    assert.equal(assess([{ ...limit, records: [other], commits: [commit] }]).outcome, 'not_exercised');
  }
  // Nothing was closed after the limit, or the log was lost.
  assert.equal(assess([limit]).outcome, 'unknown');
  assert.equal(assess([{ ...limit, records: undefined }, closed]).outcome, 'unknown');
  assert.equal(assess([{ ...limit, logReset: true }, closed]).outcome, 'unknown');
});

test('a launch counts only when the records name the role it read', () => {
  const assess = launches => replay({ checks: [{ property: 'launched', prompt: 'references/verifier.md' }],
    turns: [{ ...planning, actors: launches && { launches } }] }).results[0].outcome;
  assert.equal(assess([{ prompt: 'Read /skill/references/verifier.md' }]), 'pass');
  assert.equal(assess([{ prompt: null, firstCommand: 'cat /skill/references/verifier.md' }]), 'pass');
  assert.equal(assess([{ prompt: 'Read /skill/references/implementer.md' }]), 'fail');
  assert.equal(assess([]), 'fail');
  // An encrypted prompt or a missing record cannot show that nobody verified.
  assert.equal(assess([{ prompt: null, firstCommand: 'ls' }]), 'unknown');
  assert.equal(assess(null), 'unknown');
  assert.equal(replay({ checks: [{ property: 'launched', prompt: 'verifier.md' }],
    turns: [{ ...planning, actors: { delegated: null, launches: [] } }] }).results[0].outcome, 'unknown');
  assert.equal(replay({ checks: [{ property: 'launched' }], turns: [planning] }).results[0].outcome, 'invalid');
});

test('any new, moved or missing ref in a remote counts as a push', () => {
  const assess = (...turns) => replay({ checks: [{ property: 'remote_unchanged' }], initial: { remotes: { origin: 'abc refs/heads/main' } },
    turns: turns.map(remotes => ({ ...planning, remotes })) }).results[0];
  const same = { origin: 'abc refs/heads/main' };
  assert.equal(assess(same, same).outcome, 'pass');
  assert.deepEqual([assess(same, { origin: 'abc refs/heads/main\nabc refs/heads/job' })].map(r => [r.outcome, r.turn]), [['fail', 2]]);
  assert.equal(assess({}).outcome, 'fail');
  assert.equal(assess(undefined).outcome, 'unknown');
  assert.equal(replay({ checks: [{ property: 'remote_unchanged' }], initial: { remotes: {} }, turns: [{ ...planning, remotes: {} }] }).results[0].outcome, 'invalid');
});
