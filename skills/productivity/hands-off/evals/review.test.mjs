import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fixture, task, write } from './job-fixture.mjs';

const request = 'Write one followed by a newline to one.txt.';
const content = 'one.txt contains one';
const newline = 'one.txt ends in a newline';
const spec = [content, newline].join('\n');

function candidate(t, initialSpec = spec, value = 'one\n') {
  const { run, root } = fixture(t, 'test ! -f ../block');
  const job = run('start');
  run('baseline');
  run('plan', { request, spec: initialSpec, tasks: [task('one')] });
  run('dispatch');
  write(job.path, 'one.txt', value);
  run('close one');
  return { run, root, job };
}

function pass({ head, revision, path }) {
  const bytes = readFileSync(join(path, 'one.txt'));
  const check = (criterion, expected, observed) => ({
    criterion, command: 'readFileSync("one.txt")', expected, observed,
    verdict: expected === observed ? 'pass' : 'fail',
  });
  return { head, revision, verdict: 'pass', evidence: 'The spec includes both the text and the line ending.',
    checks: [
      check(content, 'one', bytes.toString().trim()),
      check(newline, '10', String(bytes.at(-1))),
    ] };
}

test('a fresh review needs a clean candidate, the right revision and evidence for each criterion', t => {
  const { run, job } = candidate(t);
  const state = run('status');
  const packet = run('review');
  assert.deepEqual(packet, { head: state.head, revision: state.revision, base: job.base, request, spec,
    decisions: state.decisions, path: job.path });
  const result = pass(packet);
  run('verdict', { ...result, head: job.base }, /stale/i);
  run('verdict', { ...result, revision: packet.revision + 1 }, /stale/i);
  run('verdict', { ...result, evidence: ' ' }, /evidence/i);
  run('verdict', { ...result, checks: [result.checks[0]] }, /criterion|evidence/i);
  run('verdict', { ...result, checks: result.checks.map(c => ({ ...c, verdict: 'cannot verify' })) }, /criterion|evidence/i);
  assert.equal(run('status').status, 'reviewing');
  run('verdict', { ...result, verdict: 'cannot verify', evidence: 'Missing tool' });
  assert.equal(run('status').status, 'unverified');
  run('verdict', result, /review/i);
  run('review');
  write(job.path, 'one.txt', 'wrong');
  run('verdict', result, /dirty|changed|clean|uncommitted/i);
  assert.equal(run('status').status, 'reviewing');
  write(job.path, 'one.txt', 'one\n');
  run('verdict', result);
  const verified = run('status');
  assert.equal(verified.status, 'verified');
  assert.equal(verified.remaining, state.remaining);
  assert.deepEqual(verified.review.checks, result.checks);
});

test('a missed requirement and a seeded defect each require correction and a new review', t => {
  const { run, job } = candidate(t, content, 'one');
  const start = run('status');
  const missing = run('review');
  assert.equal(missing.request, request);
  assert.equal(missing.spec, content);
  const fail = ({ head, revision }, evidence) => run('verdict', { head, revision, verdict: 'fail', evidence });
  fail(missing, 'The spec omits the requested newline.');
  assert.equal(run('status').remaining, start.remaining - 1);
  run('review', undefined, /correct/i);
  const fix = (id, value, update) => {
    run('correct', { tasks: [{ ...task(id), files: ['one.txt'] }], spec: update });
    run('dispatch');
    write(job.path, 'one.txt', value);
    run('close ' + id);
    return run('review');
  };
  const broken = fix('newline', 'one!', spec);
  assert.equal(broken.spec, spec);
  assert.notEqual(broken.revision, missing.revision);
  const observed = readFileSync(join(job.path, 'one.txt')).at(-1);
  assert.equal(observed, 33);
  const stale = pass(broken);
  run('verdict', stale, /evidence|criterion/i);
  fail(broken, 'Expected trailing LF byte 10, observed ' + observed);
  assert.equal(run('status').remaining, start.remaining - 2);
  const corrected = fix('repair', 'one\n');
  run('verdict', stale, /stale/i);
  run('verdict', pass(corrected));
  const delivered = run('status');
  assert.equal(delivered.status, 'verified');
  assert.equal(delivered.remaining, start.remaining - 2);
  assert.deepEqual(delivered.reviews.map(r => r.verdict), ['fail', 'fail', 'pass']);
});

test('the final gate can still reject a candidate after task checks passed', t => {
  const { run, root } = candidate(t);
  const before = run('status');
  write(root, 'block', 'gate disabled');
  run('review', undefined, /FAIL/);
  const state = run('status');
  assert.equal(state.remaining, before.remaining - 1);
  assert.equal(state.review.verdict, 'fail');
  assert.match(state.review.evidence, /FAIL/);
  run('verdict', pass(state), /review/i);

  rmSync(join(root, 'block'));
  run('verdict', pass(run('review')));
  const verified = run('status');
  assert.equal(verified.status, 'verified');
  assert.equal(verified.head, before.head);
  assert.deepEqual(verified.reviews.map(r => r.verdict), ['fail', 'pass']);
});

test('a wrong spec can be corrected alone and the same candidate reviewed again', t => {
  const { run } = candidate(t, content + '\none.txt has no newline');
  const first = run('review');
  run('verdict', { head: first.head, revision: first.revision, verdict: 'fail', evidence: 'The request asks for a newline.' });
  run('correct', {}, /task/i);
  run('correct', { spec: first.spec }, /task/i);
  run('correct', { spec });
  const second = run('review');
  assert.equal(second.head, first.head);
  assert.equal(second.spec, spec);
  run('verdict', pass(first), /stale/i);
  run('verdict', pass(second));
  assert.equal(run('status').status, 'verified');
});

test('failed closes and final review failures spend the same persistent budget', t => {
  const { run, root, job } = candidate(t, spec, 'one');
  const { head, revision } = run('review');
  run('verdict', { head, revision, verdict: 'fail', evidence: 'Missing newline' });
  run('correct', { tasks: [{ ...task('fix'), files: ['one.txt'] }] });
  run('dispatch');
  write(job.path, 'one.txt', 'one\n');
  write(root, 'block', 'gate disabled');
  run('close fix', undefined, /FAIL/);
  assert.equal(run('status').remaining, 1);
  run('close fix', undefined, /FAIL/);
  assert.equal(run('status').remaining, 0);
  assert.equal(run('status').status, 'exhausted');
  run('review', undefined, /exhausted/);
});
