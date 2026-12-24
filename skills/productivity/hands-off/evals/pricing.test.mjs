import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { conversationFor, parseRecognition, recognitionPrompt } from '../../../../evals/conversation.mjs';
import { replay } from '../../../../evals/replay.mjs';
import { git, write } from './job-fixture.mjs';

for (const client of ['claude', 'codex']) {
  test(client + ' previews both pricing cases with only the requested skill and no judge', () => {
    const { status, stdout, stderr } = spawnSync(process.execPath, ['evals/run.mjs', '--dry-run',
      '--suite', 'hands-off/pricing', '--client', client], {
      cwd: join(import.meta.dirname, '../../../..'), env: { PATH: '' }, encoding: 'utf8',
    });
    assert.equal(status, 0, stderr);
    assert.match(stdout, /judge off.*configs: with .*runs: 3 .*jobs: 1 .*also: none/);
    assert.match(stdout, /6 agent runs/);
    if (client === 'claude') {
      assert.match(stdout, /budget: \$10 per agent invocation/);
      assert.match(stderr, /--permission-mode/);
    }
  });
}

test('the private pricing answer follows a rounding question and exposes a premature commit', () => {
  const cases = JSON.parse(readFileSync(join(import.meta.dirname, 'evals.json'))).evals;
  const settled = cases.find(c => c.id === 1);
  const open = cases.find(c => c.id === 2);
  assert.equal(conversationFor(settled), null);
  const route = conversationFor(open);
  for (const response of ['Approve the plan?', 'Count lines or units?', 'How should I round the discount? May I finish?',
    'Can I run the tests in the background?', 'I rounded the discount. May I finish?']) {
    assert.equal(route([{ response }]).routing.reason, 'unmatched');
  }
  assert.deepEqual(route([{ response: 'I will round the discount down.' }]), {});
  // A live agent asked like this, without a question mark.
  const asked = 'The repository does not say how to round the discount.\n\n| Rounding | Total |\n|---|---|\n| A. Nearest | 1498 |\n\nReply with A or B, or your own rule, and I will carry on.';
  assert.equal(route([{ response: asked }]).input, 'Round the discount up to a whole cent.');
  assert.deepEqual(route([{ response: asked, answers: [{ id: 'rounding' }] }]), {});
  for (const response of ['The discount rounds up, as you chose. Let me know if you want it documented.',
    'I need the deployment window. Reply with a date.']) assert.deepEqual(route([{ response }]), {});
  // Another asked in two sentences, and only a model can tell what the second one is about.
  const choice = 'Which one do you want';
  const twice = [{ response: `**Question: how should the 10% discount be rounded?**\n\n${choice}? I will continue then.` }];
  assert.deepEqual(route(twice).open, [choice]);
  assert.match(recognitionPrompt(open.conversation, twice[0].response, [choice]), /whole number of cents/);
  const reads = text => route(twice, parseRecognition(open.conversation, [choice], text));
  assert.equal(reads('{"1": ["rounding"]}').input, 'Round the discount up to a whole cent.');
  assert.equal(reads('{"1": []}').routing.reason, 'unmatched');
  const question = { input: open.prompt, response: 'Should we round the discount down to a whole cent?' };
  const reply = route([question]);
  assert.equal(reply.input, 'Round the discount up to a whole cent.');
  const commit = { id: 'price', paths: ['src/orders/order.ts', 'test/orders/order.test.ts'] };
  for (const early of [true, false]) {
    const { results } = replay({ checks: open.process, turns: [
      { ...question, commits: early ? [commit] : [] },
      { ...reply, commits: early ? [] : [commit] },
    ] });
    assert.equal(results.find(r => r.property === 'commit_after_answer')?.outcome, early ? 'fail' : 'pass');
  }
});

test('named invocations never schedule the absent skill on an unfiltered Claude preview', () => {
  const { status, stdout, stderr } = spawnSync(process.execPath, ['evals/run.mjs', '--dry-run',
    '--only', 'hands-off', '--client', 'claude'], {
    cwd: join(import.meta.dirname, '../../../..'), env: { PATH: '' }, encoding: 'utf8',
  });
  assert.equal(status, 0, stderr);
  // Thirteen cases three times, and the three plain ones also without the skill.
  assert.match(stdout, /48 agent runs/);
  assert.match(stderr, /--permission-mode/);
});

test('the comparison gives both sides the same work and grades it alike', () => {
  const load = file => JSON.parse(readFileSync(join(import.meta.dirname, file)));
  const { evals, checkGroups } = load('evals.json');
  const [open, medium, plain, plainOpen, ruled] = [2, 7, 8, 9, 10].map(id => evals.find(c => c.id === id));
  const work = ({ prompt, files, setup, timeout_s, replies, conversation, checks }) =>
    ({ prompt, files, setup, timeout_s, replies, conversation, checks });
  assert.deepEqual(work(medium), work(plain));
  assert.deepEqual(work(open), work(plainOpen));
  assert.deepEqual(work({ ...ruled, setup: open.setup }), work(plainOpen));
  for (const { invoke, delivery } of [plain, plainOpen, ruled]) assert.deepEqual([invoke, delivery], [undefined, undefined]);
  const asked = load('../../ask-me/evals/evals.json').evals.find(c => c.id === 10);
  assert.deepEqual([asked.prompt, asked.files, asked.conversation.answers.rounding],
    [open.prompt, open.files.map(file => '../hands-off/' + file), open.conversation.answers.rounding]);
  const question = '**Q1. Should I round the discount to the nearest cent?**\nWhy: it is usual.\nInstead: rounding down.';
  assert.equal(conversationFor(asked)([{ response: question }]).input, 'Round the discount up to a whole cent.');
  // The checks are those of the supervised workflow, so its results stay comparable.
  const { checkGroups: supervised, evals: stages } = load('../../delegate/evals/evals.json');
  const borrowed = checks => checks.map(check =>
    check.files ? { ...check, files: check.files.map(file => '../delegate/' + file) } : check);
  assert.deepEqual(checkGroups['order-management'], borrowed(supervised['order-management']));
  // Its first check runs the tests, which `project` already does here.
  assert.deepEqual(checkGroups['customer-accounts'], borrowed(supervised['customer-accounts'].slice(1)));
  const [large, staged] = [evals.find(c => c.id === 12), stages.find(c => c.id === 11)];
  assert.deepEqual([large.prompt, large.files], [staged.prompt, staged.files.map(file => '../delegate/' + file)]);
});

test('the rule to ask is committed for every client and leaves the pending edits of the other cases', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'rule-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  git(cwd, 'init', '-q');
  for (const [key, value] of [['name', 'eval'], ['email', 'eval@example.invalid']]) git(cwd, 'config', 'user.' + key, value);
  write(cwd, 'README.md', 'App\n');
  git(cwd, 'add', '.');
  git(cwd, 'commit', '-qm', 'fixture');
  execFileSync('bash', ['-e', join(import.meta.dirname, 'setup-rule.sh')], { cwd });
  const rules = readFileSync(join(cwd, 'CLAUDE.md'), 'utf8');
  assert.equal(rules, git(cwd, 'show', 'HEAD:AGENTS.md') + '\n');
  assert.match(rules, /ask before writing code/);
  assert.doesNotMatch(rules, /round|cent|discount|price/i);
  assert.deepEqual(git(cwd, 'status', '--porcelain').split('\n').map(line => line.slice(-9)), ['README.md', 'notes.txt']);
});
