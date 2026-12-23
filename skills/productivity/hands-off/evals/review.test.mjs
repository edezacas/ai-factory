import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fixture, git, plan, task, write } from './job-fixture.mjs';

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
  const check = (criterion, quote, expected, observed) => ({
    criterion, source: 'user', quote, command: 'readFileSync("one.txt")', expected, observed,
    verdict: expected === observed ? 'pass' : 'fail',
  });
  return { head, revision, verdict: 'pass', evidence: 'The spec includes both the text and the line ending.',
    checks: [
      check(content, 'Write one', 'one', bytes.toString().trim()),
      check(newline, 'followed by a\n newline', '10', String(bytes.at(-1))),
    ] };
}

test('a fresh review needs a clean candidate, the right revision and evidence for each criterion', t => {
  const { run, job } = candidate(t);
  const state = run('status');
  const packet = run('review');
  assert.deepEqual(packet, { head: state.head, revision: state.revision, base: job.base, requests: [request], spec,
    decisions: state.decisions, path: packet.path, verdict: job.path + '.verdict.json', scratch: packet.scratch,
    gate: [{ name: 'check', run: 'test ! -f ../block' }], check: packet.check });
  assert.notEqual(packet.path, job.path);
  assert.equal(git(packet.path, 'rev-parse', 'HEAD'), state.head);
  const result = pass(packet);
  run('verdict', { ...result, head: job.base }, /stale/i);
  run('verdict', { ...result, revision: packet.revision + 1 }, /stale/i);
  run('verdict', { ...result, evidence: ' ' }, /evidence/i);
  run('verdict', { ...result, verdict: 'maybe' }, /invalid verdict/i);
  run('verdict', { ...result, checks: undefined }, /each check/i);
  run('verdict', { ...result, checks: [result.checks[0]] }, /criterion|evidence/i);
  run('verdict', { ...result, checks: result.checks.map(c => ({ ...c, verdict: 'cannot verify' })) }, /criterion|evidence/i);
  assert.equal(run('status').status, 'reviewing');
  run('verdict', { ...result, verdict: 'cannot verify', evidence: 'Missing tool' });
  assert.equal(run('status').status, 'unverified');
  run('verdict', result, /review/i);
  write(job.path, 'one.txt', 'wrong');
  run('review', undefined, /uncommitted/i);
  write(job.path, 'one.txt', 'one\n');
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
  assert.deepEqual(missing.requests, [request]);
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

test('an exhausted job goes on with the reply of the user and keeps its work', t => {
  const { run, root, job } = candidate(t, spec, 'one');
  run('continue', { request: 'Go on' }, /not exhausted/i);
  const { head, revision } = run('review');
  run('verdict', { head, revision, verdict: 'fail', evidence: 'Missing newline' });
  run('correct', { tasks: [{ ...task('fix'), files: ['one.txt'] }] });
  run('dispatch');
  write(job.path, 'one.txt', 'one\n');
  write(root, 'block', 'gate disabled');
  for (let i = 0; i < 2; i++) run('close fix', undefined, /FAIL/);
  const before = run('status');
  run('close fix', undefined, /ask the user[^]*continue/i);
  for (const words of [{}, { request: ' ' }]) run('continue', words, /words of the user/i);
  assert.equal(run('status').status, 'exhausted');

  const reply = 'Go on, the gate is back.';
  run('continue', { request: reply });
  assert.deepEqual(run('status'), { ...before, status: 'active', remaining: 3, requests: [request, reply] });
  assert.equal(readFileSync(join(job.path, 'one.txt'), 'utf8'), 'one\n');
  rmSync(join(root, 'block'));
  run('close fix');
  const packet = run('review');
  assert.deepEqual(packet.requests, [request, reply]);
  run('verdict', pass(packet));
  assert.equal(run('status').status, 'verified');
});

test('continuing after a rejected review still needs a correction', t => {
  const { run } = candidate(t);
  for (let i = 0; i < 3; i++) {
    const { head, revision } = run('review');
    run('verdict', { head, revision, verdict: 'fail', evidence: 'Finding ' + i });
    if (i < 2) run('correct', { spec: spec + '\none.txt has one line ' + i });
  }
  assert.equal(run('status').status, 'exhausted');
  run('continue', { request: 'Go on' });
  run('review', undefined, /correct the failed candidate/i);
  run('correct', { spec });
  run('verdict', pass(run('review')));
  assert.equal(run('status').status, 'verified');
});

function ignoring(t, gate) {
  const { root, original, run } = fixture(t, gate);
  write(original, '.gitignore', '*.local\ndeps\n');
  git(original, 'add', '.');
  git(original, 'commit', '-qm', 'ignore');
  return { root, run, job: run('start') };
}
const verdict = ({ head, revision, requests }, criterion) => ({ head, revision, verdict: 'pass', evidence: 'Observed in the copy.',
  checks: [{ criterion, source: 'user', quote: requests[0], command: 'cat one.txt', expected: 'one', observed: 'one', verdict: 'pass' }] });

test('a file missing from the commit fails the review although the job worktree has it', t => {
  const { run, job } = ignoring(t, 'test ! -f one.txt || test -f price.local');
  run('baseline');
  run('plan', plan(task('one')));
  run('dispatch');
  write(job.path, 'one.txt', 'one');
  write(job.path, 'price.local', '915');
  run('close one');
  run('review', undefined, /FAIL/);
  const failed = run('status');
  assert.equal(failed.review.verdict, 'fail');
  assert.equal(failed.remaining, 2);

  run('correct', { tasks: [{ ...task('track'), files: ['.gitignore', 'price.local'] }] });
  run('dispatch');
  write(job.path, '.gitignore', 'deps\n');
  run('close track');
  const packet = run('review');
  assert.equal(run('verdict', verdict(packet, packet.spec)).status, 'verified');
});

test('the review prepares its own copy with the project setup and removes it after the verdict', t => {
  const { run, job } = ignoring(t, 'test -f deps/installed');
  run('baseline', undefined, /FAIL/);
  run(['baseline', 'mkdir -p deps && touch deps/installed']);
  run('plan', plan(task('one')));
  run('dispatch');
  write(job.path, 'one.txt', 'one');
  run('close one');
  const packet = run('review');
  assert.ok(existsSync(join(packet.path, 'deps/installed')));
  assert.equal(packet.setup, 'mkdir -p deps && touch deps/installed');
  run('verdict', verdict(packet, packet.spec));
  assert.ok(!existsSync(packet.path));
  assert.ok(existsSync(join(job.path, 'deps/installed')));
  assert.equal(run('status').status, 'verified');
});

test('a setup that cannot prepare the copy costs no attempt and can be replaced', t => {
  const { run, job } = ignoring(t, 'test -f deps/installed');
  mkdirSync(join(job.path, 'deps'));
  write(job.path, 'deps/installed', '');
  run('baseline');
  run('plan', plan(task('one')));
  run('dispatch');
  write(job.path, 'one.txt', 'one');
  run('close one');
  run(['review', 'exit 3'], undefined, /setup/i);
  run(['review', 'echo edited > user'], undefined, /changed/i);
  assert.equal(run('status').remaining, 3);
  assert.equal(run('status').review, undefined);
  const packet = run(['review', 'mkdir deps && touch deps/installed']);
  assert.equal(run('verdict', verdict(packet, packet.spec)).remaining, 3);
});

test('a verdict on a copy the verifier edited is rejected and the next review starts clean', t => {
  const { run, job } = candidate(t);
  const edited = run('review');
  write(edited.path, 'one.txt', 'patched');
  run('verdict', pass({ ...edited, path: job.path }), /changed/i);
  assert.equal(run('status').status, 'reviewing');
  assert.equal(readFileSync(join(job.path, 'one.txt'), 'utf8'), 'one\n');
  const committed = run('review');
  write(committed.path, 'one.txt', 'patched');
  git(committed.path, 'commit', '-qam', 'patch');
  run('verdict', pass({ ...committed, path: job.path }), /changed/i);
  const fresh = run('review');
  assert.equal(readFileSync(join(fresh.path, 'one.txt'), 'utf8'), 'one\n');
  rmSync(fresh.path, { recursive: true });
  run('verdict', pass({ ...fresh, path: job.path }), /review again/i);
  run('verdict', pass(run('review')));
  assert.equal(run('status').status, 'verified');
});

test('the review never replaces a folder it did not create', t => {
  const { run } = candidate(t);
  const { path } = run('review');
  rmSync(path, { recursive: true });
  mkdirSync(path);
  write(path, 'notes', 'mine');
  run('review', undefined, /./);
  assert.equal(readFileSync(join(path, 'notes'), 'utf8'), 'mine');
  assert.equal(run('status').remaining, 3);
});

test('a tool missing from the review copy costs no attempt', t => {
  const { run, job } = ignoring(t, 'deps/tool');
  mkdirSync(join(job.path, 'deps'));
  write(job.path, 'deps/tool', '#!/bin/sh\n');
  chmodSync(join(job.path, 'deps/tool'), 0o755);
  run('baseline');
  run('plan', plan(task('one')));
  run('dispatch');
  write(job.path, 'one.txt', 'one');
  run('close one');
  run('review', undefined, /not found/);
  assert.equal(run('status').remaining, 3);
  const packet = run(['review', "mkdir deps && printf '#!/bin/sh\\n' > deps/tool && chmod +x deps/tool"]);
  assert.equal(run('verdict', verdict(packet, packet.spec)).status, 'verified');
});

test('the verifier receives every request and decision with its source', t => {
  const { run, original } = fixture(t);
  write(original, 'ROUNDING.md', 'Prices.\n\nRound discounts\ndown.\n');
  git(original, 'add', '.');
  git(original, 'commit', '-qm', 'rule');
  const job = run('start');
  run('baseline');
  const rule = { question: 'How to round?', answer: 'Down', source: 'ROUNDING.md', quote: 'Round discounts down.' };
  const early = { question: 'Lines or units?', answer: 'Units', source: 'user', quote: 'units, of course' };
  const reply = request + '\n\nUnits,  of course. I mean units, of\ncourse.';
  const input = { ...plan(task('one')), request: reply, spec };
  run('plan', { ...input, decisions: [{ ...rule, source: 'absent.md' }] }, /source/i);
  run('plan', { ...input, decisions: [{ ...rule, source: undefined }] }, /source/i);
  // A file settles only what it says.
  run('plan', { ...input, decisions: [{ ...rule, quote: undefined }] }, /ROUNDING\.md.*ask the user/i);
  run('plan', { ...input, decisions: [{ ...rule, quote: ' ' }] }, /ROUNDING\.md.*ask the user/i);
  run('plan', { ...input, decisions: [{ ...rule, quote: 'Round discounts half up.' }] }, /ROUNDING\.md.*ask the user/i);
  // Nor does the user settle what only the coordinator says.
  run('plan', { ...input, decisions: [{ ...early, quote: undefined }] }, /user.*Lines or units.*request.*ask the user/is);
  run('plan', { ...input, decisions: [{ ...early, quote: 'Yes, units count' }] }, /user.*Lines or units.*request.*ask the user/is);
  run('plan', { ...input, request, decisions: [early] }, /user.*Lines or units/i);
  run('plan', { ...input, decisions: [rule, early] });
  run('hold one', { question: 'Uppercase?' });
  run('answer one', { answer: 'no', brief: 'Write one' });
  run('dispatch');
  write(job.path, 'one.txt', 'one\n');
  run('close one');
  const first = run('review');
  run('verdict', pass(first));
  const later = 'Also write two.txt.';
  const use = { question: 'Which text?', answer: 'two', source: 'user', quote: 'write two' };
  run('correct', { request: later, tasks: [task('two')], spec: spec + '\ntwo.txt contains two', decisions: [use] });
  run('dispatch');
  write(job.path, 'two.txt', 'two');
  run('close two');
  const second = run('review');
  assert.deepEqual(second.requests, [reply, later]);
  assert.deepEqual(second.decisions, [rule, early, { task: 'one', question: 'Uppercase?', answer: 'no', source: 'user' }, use]);
});

test('a pass quotes the words that settle each criterion, from the user or the base commit', t => {
  const { run, root, original } = fixture(t);
  write(original, 'RULES.md', 'Files end in\na newline.');
  git(original, 'add', '.');
  git(original, 'commit', '-qm', 'rules');
  const { path } = run('start');
  run('baseline');
  run('plan', { request, spec: [content, newline].join('\n'), tasks: [{ ...task('one'), files: ['one.txt', 'NEW.md'] }],
    decisions: [{ question: 'Which file?', answer: 'The rules say so', source: 'RULES.md', quote: 'Files end in' },
      { question: 'Which text?', answer: 'The word one', source: 'user', quote: 'Write one' }] });
  run('hold one', { question: 'Which case?' });
  run('answer one', { answer: 'Lower case, please.', brief: 'Add one' });
  run('dispatch');
  write(path, 'one.txt', 'one\n');
  write(path, 'NEW.md', 'Files contain one.');
  run('close one');
  const result = pass(run('review'));
  const [first, second] = result.checks;
  const cite = (source, quote) => ({ ...result, checks: [first, { ...second, source, quote }] });
  for (const [source, quote] of [
    [undefined, undefined], ['user', undefined], ['user', ' '], ['spec', newline],
    ['user', newline], ['user', 'The rules say so'], ['user', 'The word one'], ['user', 'Which case?'],
    ['RULES.md', 'Files contain one'], ['NEW.md', 'Files contain one.'], ['missing.md', 'Files'],
  ]) run('verdict', cite(source, quote), /no words.*one\.txt ends in a newline/i);
  assert.equal(run('status').status, 'reviewing');
  run('verdict', { ...result, checks: [first, second, { ...second, quote: 'in upper case' }] }, /no words/i);
  assert.equal(run('status').remaining, 3);
  assert.equal(run('verdict', { ...result, checks: [first, { ...second, source: 'RULES.md', quote: 'end in a newline' },
    { ...second, quote: 'Lower case' }] }).status, 'verified');
});

test('the verifier can check its own verdict without recording it', t => {
  const { run, root } = candidate(t);
  const packet = run('review');
  const saved = join(root, 'original/.git/hands-off/shop/job.json');
  // The verifier may stand outside the repository when it runs the command.
  const check = verdict => {
    const before = readFileSync(saved, 'utf8');
    if (verdict) writeFileSync(packet.verdict, JSON.stringify(verdict));
    const { status, stdout, stderr } = spawnSync('sh', ['-c', packet.check], { cwd: root, encoding: 'utf8' });
    assert.equal(readFileSync(saved, 'utf8'), before);
    return { status, output: stdout + stderr };
  };
  const refuse = (verdict, message) => {
    const { status, output } = check(verdict);
    assert.equal(status, 1, output);
    assert.match(output, message);
  };
  const result = pass(packet);
  const [first, second] = result.checks;
  refuse(null, /no verdict/i);
  refuse({ ...result, head: '0' }, /stale/i);
  refuse({ ...result, checks: [first] }, /newline/);
  refuse({ ...result, checks: [first, { ...second, quote: newline }] }, /no words.*newline.*spec.*fail/is);
  writeFileSync(join(packet.path, 'probe'), '');
  refuse(result, /copy changed/i);
  rmSync(join(packet.path, 'probe'));
  assert.deepEqual(check(result), { status: 0, output: '{"verdict":"pass","valid":true}\n' });
  assert.equal(check({ ...result, verdict: 'fail', checks: [] }).status, 0);
  assert.equal(run('verdict', result).status, 'verified');
  run('check', undefined, /no pending review/i);
});

test('a pass needs every criterion covered and accepts extra passing checks', t => {
  const { run } = candidate(t);
  const packet = run('review');
  const result = pass(packet);
  const [first, second] = result.checks;
  const { source, quote, ...probe } = first;
  const extra = { ...probe, criterion: 'The user file is unchanged' };
  run('verdict', { ...result, checks: [first, extra] }, /newline/);
  run('verdict', { ...result, checks: [first, first] }, /newline/);
  run('verdict', { ...result, checks: [...result.checks, { ...extra, verdict: 'fail' }] }, /evidence/i);
  run('verdict', { ...result, checks: [...result.checks, { ...extra, observed: '' }] }, /evidence/i);
  assert.equal(run('verdict', { ...result, checks: [first, first, second, extra] }).status, 'verified');
});

test('three reviews without a result stop until the user settles what is missing', t => {
  const { run } = candidate(t);
  const blocked = arg => {
    const { head, revision } = run('review');
    return run('verdict' + arg, { head, revision, verdict: 'cannot verify', evidence: 'No access to the printer' });
  };
  blocked('');
  blocked(' coordinator');
  assert.equal(blocked('').status, 'unverified');
  run('review', undefined, /printer/);
  const settled = { question: 'How to reach the printer?', answer: 'Through the emulator', source: 'user', quote: 'Use the emulator' };
  run('correct', { decisions: [settled] }, /user.*printer/i);
  run('correct', { request: 'Use the emulator, please.', decisions: [settled] });
  const packet = run('review');
  const result = pass(packet);
  run('verdict coordinator', result, /coordinator/i);
  assert.equal(run('verdict', result).review.evidence, result.evidence);
  const { reviews, remaining } = run('status');
  assert.deepEqual(reviews.map(r => r.author), ['verifier', 'coordinator', 'verifier', 'verifier']);
  assert.equal(remaining, 3);
});

test('a verified job stops vouching for a changed worktree and accepts no second review', t => {
  const { run, job } = candidate(t);
  run('verdict', pass(run('review')));
  run('review', undefined, /already verified/i);
  assert.equal(run('status').status, 'verified');

  write(job.path, 'one.txt', 'edited');
  run('status', undefined, /uncommitted/i);
  write(job.path, 'one.txt', 'one\n');
  assert.equal(run('status').status, 'verified');

  write(job.path, 'user', 'by hand');
  git(job.path, 'commit', '-qam', 'later');
  const { status, review, remaining } = run('status');
  assert.deepEqual([status, review, remaining], ['active', undefined, 3]);
  assert.equal(run('list')[0].status, 'active');
  const packet = run('review');
  assert.equal(packet.head, git(job.path, 'rev-parse', 'HEAD'));
  assert.equal(run('verdict', pass(packet)).status, 'verified');

  git(job.path, 'reset', '-q', '--hard', 'HEAD^');
  run('status', undefined, /unexpected job HEAD/i);
  git(job.path, 'reset', '-q', '--hard', packet.head);
  assert.equal(run('status').status, 'verified');
});

test('the review never removes a worktree of the user at its path', t => {
  const { run, root, job } = candidate(t);
  const { path } = run('review');
  git(job.path, 'worktree', 'remove', '--force', path);
  git(job.path, 'worktree', 'add', '-qb', 'mine', path);
  write(path, 'notes', 'mine');
  run('review', undefined, /in use/i);
  assert.equal(readFileSync(join(path, 'notes'), 'utf8'), 'mine');

  const other = join(root, 'other');
  git(job.path, 'worktree', 'move', path, other);
  git(other, 'switch', '-q', '--detach');
  symlinkSync(other, path);
  run('review', undefined, /in use/i);
  assert.equal(readFileSync(join(other, 'notes'), 'utf8'), 'mine');
});

test('a check that rewrites the review copy stops the review without costing an attempt', t => {
  const { run, job } = ignoring(t, 'case "$PWD" in *.review) echo snapshot > user;; esac');
  run('baseline');
  run('plan', plan(task('one')));
  run('dispatch');
  write(job.path, 'one.txt', 'one');
  run('close one');
  run('review', undefined, /changed/i);
  const { status, remaining } = run('status');
  assert.deepEqual([status, remaining], ['active', 3]);
});

test('the verdict comes only from the file the verifier wrote for this review', t => {
  const { run, job } = candidate(t);
  const packet = run('review');
  const stale = JSON.stringify(pass(packet));
  assert.equal(packet.verdict, job.path + '.verdict.json');
  assert.equal(run('verdict', JSON.parse(stale)).status, 'verified');
  assert.ok(!existsSync(packet.verdict));

  run('correct', { spec: spec + '\n' + 'one.txt exists' });
  writeFileSync(packet.verdict, stale);
  run('review');
  assert.ok(!existsSync(packet.verdict));
  const script = join(import.meta.dirname, '../../../../packages/codex/skills/hands-off/assets/job.mjs');
  const sent = spawnSync(process.execPath, [script, 'verdict', 'shop'], { cwd: job.path, encoding: 'utf8', input: stale });
  assert.equal(sent.status, 1);
  assert.match(sent.stderr, /no verdict at/i);
  assert.equal(run('status').status, 'reviewing');
});

test('the review prints only the path of the packet, so nobody retypes it', t => {
  const { job, root } = candidate(t);
  const script = join(import.meta.dirname, '../../../../packages/codex/skills/hands-off/assets/job.mjs');
  const { stdout } = spawnSync(process.execPath, [script, 'review', 'shop'], { cwd: job.path, encoding: 'utf8', env: { ...process.env, TMPDIR: root } });
  const printed = JSON.parse(stdout);
  assert.deepEqual(Object.keys(printed), ['packet']);
  assert.equal(JSON.parse(readFileSync(printed.packet)).head, git(job.path, 'rev-parse', 'HEAD'));
  assert.equal(git(job.path, 'status', '--porcelain'), '');
});

test('each worker gets a private scratch directory that goes away with its work', t => {
  const { run } = fixture(t);
  const { path } = run('start');
  run('baseline');
  run('plan', { request, spec, tasks: [task('one')] });
  run('dispatch');
  const { scratch, tasks: [{ file }] } = run('status');
  assert.match(readFileSync(file, 'utf8'), new RegExp(`Scratch directory: ${scratch}\n`));
  write(scratch, 'backup', 'mine');
  run('hold one', { question: 'Which text?' });
  run('answer one', { answer: 'one', brief: 'Write it' });
  assert.ok(existsSync(join(scratch, 'backup')));
  // A reboot can clear temporary folders under a running task.
  rmSync(scratch, { recursive: true });
  run('revise one', { brief: 'Write one' });
  const again = run('status').scratch;
  assert.ok(existsSync(again));
  write(path, 'one.txt', 'one\n');
  run('close one');
  assert.equal(run('status').scratch, undefined);
  assert.ok(!existsSync(again));
  const packet = run('review');
  assert.ok(existsSync(packet.scratch));
  run('verdict', pass(packet));
  assert.ok(!existsSync(packet.scratch));
});
