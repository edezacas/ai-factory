import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, cpSync, readdirSync, rmSync, existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// A preview needs neither an installed client nor a built package.
function sandbox(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'eval-preview-'));
  t.after(() => rmSync(cwd, { force: true, recursive: true }));
  const modules = readdirSync(import.meta.dirname).filter(f => f.endsWith('.mjs') && !f.endsWith('.test.mjs'));
  for (const file of [...modules.map(f => 'evals/' + f), 'evals/clients', 'skills']) {
    cpSync(join(import.meta.dirname, '..', file), join(cwd, file), { recursive: true });
  }
  return cwd;
}

function preview(t, ...args) {
  const cwd = sandbox(t);
  const result = spawnSync(process.execPath, ['evals/run.mjs', '--dry-run', ...args], {
    cwd, env: { PATH: '' }, encoding: 'utf8',
  });
  assert.equal(existsSync(join(cwd, 'evals/workspace')), false);
  return result;
}

test('routine decisions preview is serial, with the plugin and no judge', t => {
  const { status, stdout, stderr } = preview(t, '--suite', 'delegate/decisions');
  assert.equal(status, 0, stderr);
  assert.match(stdout, /codex .*judge off.*configs: with .*runs: 3 .*jobs: 1/);
  assert.doesNotMatch(stdout, /delegate #5 /);
  assert.match(stdout, /delegate #25 .*4 checks/);
  assert.match(stdout, /delegate #26 .*2 checks/);
  assert.match(stdout, /delegate #27 .*5 checks/);
  assert.match(stdout, /excluded.*suite/);
  assert.match(stdout, /9 agent runs/);
});

test('overrides narrow the suite and can opt into a judge', t => {
  const { status, stdout, stderr } = preview(t, '--suite', 'delegate/decisions', '--client', 'claude',
    '--model', 'chosen', '--grade', '--judge-model', 'judge-model', '--runs', '1', '--jobs', '2', '--id', '25');
  assert.equal(status, 0, stderr);
  assert.match(stdout, /claude .*chosen .*judge judge-model.*runs: 1 .*jobs: 2/);
  assert.match(stdout, /also: ask-me,tdd,code-design,write-why,review-change/);
  assert.match(stdout, /delegate #25 /);
  assert.doesNotMatch(stdout, /delegate #26 /);
});

test('old selections keep their defaults and individual checks', t => {
  const { status, stdout, stderr } = preview(t, '--only', 'delegate', '--id', '1,8,9,10,11,12');
  assert.equal(status, 0, stderr);
  assert.match(stdout, /claude .*claude-sonnet-5-5 .*judge claude-opus-5-5.*configs: with,without/);
  for (const [id, count] of [[1,24],[8,8],[9,8],[10,15],[11,27],[12,18]]) {
    assert.ok(stdout.includes('delegate #' + id + ' with,without · ' + count + ' checks'), stdout);
  }
  assert.match(stdout, /36 agent runs/);
});

test('preview reports unsupported configs and never expands an empty selection', t => {
  const result = preview(t, '--client', 'codex', '--only', 'delegate', '--id', '8', '--configs', 'with,without');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /without: skipped on codex/);
  const empty = preview(t, '--suite', 'delegate/decisions', '--id', '11');
  assert.notEqual(empty.status, 0);
  assert.match(empty.stderr, /No runnable cases/);
});

function simulated(t, testCase, script) {
  const cwd = sandbox(t);
  const write = (file, content) => writeFileSync(join(cwd, file), content, { mode: 0o755 });
  mkdirSync(join(cwd, 'scripts'));
  mkdirSync(join(cwd, 'packages/claude-code/skills/delegate'), { recursive: true });
  write('scripts/build.mjs', '');
  mkdirSync(join(cwd, 'evals/fixtures/acme-app/node_modules'), { recursive: true });
  write('evals/fixtures/acme-app/input.txt', 'ready');
  write('skills/productivity/delegate/evals/evals.json', JSON.stringify({
    suites: { decisions: [1] },
    checkGroups: { shared: [{ name: 'input', run: 'grep -q ready input.txt' }] },
    evals: [{ id: 1, prompt: 'check', ...testCase }],
  }));
  write('claude', script);
  const run = (...args) => {
    const result = spawnSync(process.execPath, ['evals/run.mjs', '--suite', 'delegate/decisions', '--client', 'claude',
      '--also', '', '--permission-mode', 'dontAsk', '--runs', '1', ...args], {
      cwd, env: { PATH: cwd + ':' + process.env.PATH, HOME: cwd }, encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
  };
  return { cwd, run };
}

test('offline CLI records separate timings, judge usage and individual checks', t => {
  const { cwd, run: evaluate } = simulated(t, {
    assertions: ['OK'], checks: ['shared', { name: 'fails', run: 'exit 1' }],
  }, `#!/bin/sh
cat >/dev/null
case "$*" in
  *--no-session-persistence*) echo '{"type":"result","subtype":"success","result":"{\\"assertion_results\\":[{\\"text\\":\\"OK\\",\\"passed\\":true}]}","modelUsage":{"judge":{"inputTokens":5,"outputTokens":2,"cacheReadInputTokens":0,"cacheCreationInputTokens":0,"costUSD":0.1}},"total_cost_usd":0.1}' ;;
  *) echo '{"type":"result","subtype":"success","session_id":"abc","result":"OK","total_cost_usd":0.2}' ;;
esac`);
  for (const grade of [false, true]) {
    evaluate(...(grade ? ['--grade'] : []));
    const read = file => JSON.parse(readFileSync(join(cwd, 'evals/workspace', 'iteration-' + (grade ? 2 : 1), file)));
    const meta = read('benchmark.json');
    assert.ok(meta.elapsed_ms >= meta.first_result_ms && meta.first_result_ms > 0);
    const run = 'delegate/eval-1-check/with_skill/run-1/';
    assert.deepEqual(read(run + 'checks.json').map(c => [c.name, c.passed]), [['input', true], ['fails', false]]);
    const timing = read(run + 'timing.json');
    assert.ok(timing.checks_ms >= 0);
    assert.equal(timing.cost_usd, 0.2);
    const grading = read(run + 'grading.json');
    if (grade) {
      assert.equal(grading.summary.passed, 1);
      assert.equal(grading.judge_total_tokens, 7);
      assert.equal(grading.judge_cost_usd, 0.1);
    } else {
      assert.equal(grading.skipped, true);
      assert.equal(timing.judge_ms, 0);
    }
  }
});

test('bad limits and misspelled options fail closed, Claude reports the effective budget', t => {
  for (const args of [['--cases', 'bad'], ['--id'], ['--dryrun'], ['--configs', 'with,with']]) {
    const result = preview(t, '--suite', 'delegate/decisions', ...args);
    assert.notEqual(result.status, 0, args.join(' '));
  }
  const result = preview(t, '--suite', 'delegate/decisions', '--client', 'claude', '--budget', '1');
  assert.match(result.stdout, /budget: \$1/);
  assert.match(result.stderr, /--permission-mode/);
});

for (const early of [true, false]) {
  test(`replay distinguishes a commit ${early ? 'before' : 'after'} the answer with identical final files`, t => {
    const { cwd, run } = simulated(t, {
      replies: ['Round down.'],
      process: [{ property: 'commit_after_answer', path: 'input.txt', reply: 'Round down.' }],
      checks: [{ name: 'only once', run: 'echo checked >> "$HOME/calls"' }],
    }, `#!/bin/sh
set -e
commit() {
  git add input.txt
  git -c user.name=eval -c user.email=eval@example.invalid commit -qm stage
}
if [ "$(cat)" = check ]; then
  git switch -qc delegate/test
  echo done >input.txt
  ${early ? 'commit' : ''}
  echo '{"type":"assistant","message":{"id":"m","content":[{"type":"tool_use","id":"a","name":"Agent","input":{"prompt":"Implement"}}]}}'
  echo '{"type":"assistant","parent_tool_use_id":"a","message":{"id":"w","model":"small","usage":{"input_tokens":11},"content":[{"type":"tool_use","id":"b","name":"Edit","input":{"file_path":"input.txt"}}]}}'
  echo '{"type":"user","message":{"content":[{"type":"tool_result","tool_use_id":"b","content":"OK"}]}}'
  response='How to round?'
else
  ${early ? ':' : 'commit'}
  response='Done'
fi
echo '{"type":"result","subtype":"success","session_id":"abc","result":"'"$response"'"}'`);
    run();
    const dir = join(cwd, 'evals/workspace/iteration-1/delegate/eval-1-check/with_skill/run-1');
    const read = name => JSON.parse(readFileSync(join(dir, name)));
    const { initial, turns } = read('evidence.json');
    assert.equal(initial.branch, 'main');
    assert.deepEqual(initial.dirty, []);
    assert.deepEqual(turns.map(t => [t.input, t.response, t.session]), [
      ['check', 'How to round?', 'abc'], ['Round down.', 'Done', 'abc'],
    ]);
    const [first, last] = turns;
    assert.equal(first.actors.delegated, true);
    assert.equal(first.actors.edits[0].path, 'input.txt');
    assert.equal(first.actors.edits[0].worker, null);
    assert.equal(first.usage.actors.find(a => a.model === 'small').usage.input_tokens, 11);
    assert.equal(last.actors.delegated, null);
    assert.equal(last.usage.cumulative, null);
    assert.ok(first.duration_ms >= 0);
    assert.equal(first.branch, 'delegate/test');
    assert.equal(first.head, early ? last.head : initial.head);
    assert.deepEqual(first.dirty, early ? [] : [' M input.txt']);
    assert.deepEqual(last.dirty, []);
    assert.deepEqual(turns.flatMap(t => t.commits.map(c => [c.id, c.paths])), [[last.head, ['input.txt']]]);
    const original = read('process.json');
    assert.equal(original.results[0].outcome, early ? 'fail' : 'pass');
    assert.equal(original.results[0].commit, last.head);
    assert.equal(original.results[0].turn, early ? 1 : 2);
    assert.ok(original.evaluator);
    for (let i = 0; i < 2; i++) {
      const output = execFileSync(process.execPath, ['evals/replay.mjs', dir], { cwd, env: { PATH: '' } });
      assert.deepEqual(JSON.parse(output), original);
    }
    const extra = [{ property: 'held_implementation', path: 'input.txt', question: 'How to round?', reply: 'Round down.' }];
    writeFileSync(join(cwd, 'extra.json'), JSON.stringify(extra));
    const updated = execFileSync(process.execPath, ['evals/replay.mjs', dir, 'extra.json'], { cwd, env: { PATH: '' } });
    assert.equal(JSON.parse(updated).results[0].property, 'held_implementation');
    assert.equal(JSON.parse(updated).results[0].outcome, early ? 'fail' : 'pass');
    assert.deepEqual(read('process.json'), original);
    assert.equal(readFileSync(join(cwd, 'calls'), 'utf8'), 'checked\n');
  });
}

test('retain prior scope, local work, new log records and intermediate Git objects after cleanup', t => {
  const { cwd, run } = simulated(t, {
    replies: ['Continue'],
    files: ['evals/files/docs/plans/test/task.md'],
    process: [{ property: 'commit_after_answer', path: 'input.txt', reply: 'Continue' }],
  }, `#!/bin/sh
set -e
if [ "$(cat)" = check ]; then
  git config user.name eval
  git config user.email eval@example.invalid
  echo expanded > docs/plans/test/task.md
  echo plan > docs/plans/test/PLAN.md
  git add docs
  git commit -qm plan
  echo early > input.txt
  git commit -qam stage
  git reset -q --hard HEAD^
  echo pending > input.txt
  echo waiting > docs/plans/test/PROGRESS.md
  mkdir .harness
  echo '*' >.harness/.gitignore
  echo '{"script":"gate","result":"pass"}' > .harness/log.jsonl
else
  git restore input.txt
  git add docs
  git rm -qrf docs
  git commit -qm cleanup
  echo '{"script":"review","by":"user"}' >> .harness/log.jsonl
fi
echo '{"type":"result","subtype":"success","session_id":"abc","result":"OK"}'`);
  const tasks = join(cwd, 'skills/productivity/delegate/evals/files/docs/plans/test');
  mkdirSync(tasks);
  writeFileSync(join(tasks, 'task.md'), 'Only input.txt');
  run();
  const dir = join(cwd, 'evals/workspace/iteration-1/delegate/eval-1-check/with_skill/run-1');
  const { initial, turns: [first, last] } = JSON.parse(readFileSync(join(dir, 'evidence.json')));
  const plan = 'docs/plans/test/';
  assert.equal(initial.plans[plan + 'task.md'], 'Only input.txt');
  assert.equal(first.plans[plan + 'task.md'], 'expanded\n');
  assert.equal(first.plans[plan + 'PLAN.md'], 'plan\n');
  assert.equal(first.plans[plan + 'PROGRESS.md'], 'waiting\n');
  assert.deepEqual(last.plans, {});
  assert.match(first.diff, /\+pending/);
  assert.deepEqual(first.records, [{ script: 'gate', result: 'pass' }]);
  assert.deepEqual(last.records, [{ script: 'review', by: 'user' }]);
  assert.equal(first.branches.main, first.head);
  const stage = first.commits.find(c => c.paths.includes('input.txt'));
  assert.ok(stage && stage.id !== first.head);
  const result = JSON.parse(readFileSync(join(dir, 'process.json'))).results[0];
  assert.equal(result.outcome, 'fail');
  assert.equal(result.commit, stage.id);
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' });
  git('init', '-q');
  execFileSync('git', ['index-pack', '--stdin'], { cwd, input: readFileSync(join(dir, 'history.pack')) });
  assert.equal(git('show', stage.id + ':input.txt'), 'early\n');
  assert.equal(git('show', first.head + ':' + plan + 'PLAN.md'), 'plan\n');
  assert.equal(git('show', last.head + ':input.txt'), 'ready');
});

test('the setup script of a case leaves a branch, commits and local work before the first turn', t => {
  const { cwd, run } = simulated(t, {
    setup: 'evals/setup.sh',
    process: [{ property: 'commit_after_answer', path: 'input.txt', reply: 'Continue' }],
  }, `#!/bin/sh
cat >/dev/null
echo '{"type":"result","subtype":"success","session_id":"abc","result":"OK"}'`);
  writeFileSync(join(cwd, 'skills/productivity/delegate/evals/setup.sh'), `
git switch -qc work
mkdir -p docs/plans/test && echo done > docs/plans/test/PROGRESS.md
git add docs && git commit -qm 'stage 1'
echo held > input.txt
test -d "$SKILLS_DIR/delegate"
`);
  run();
  const dir = join(cwd, 'evals/workspace/iteration-1/delegate/eval-1-check/with_skill/run-1');
  const { initial, turns: [turn] } = JSON.parse(readFileSync(join(dir, 'evidence.json')));
  assert.equal(initial.branch, 'work');
  assert.equal(initial.plans['docs/plans/test/PROGRESS.md'], 'done\n');
  assert.deepEqual(turn.commits, []);
  assert.match(turn.diff, /\+held/);
  assert.equal(existsSync(join(dir, 'outputs/input.txt')), false);
});

test('a Codex setup can run the scripts in the verified plugin without installing into the workdir', t => {
  const { cwd } = simulated(t, { setup: 'evals/setup.sh' }, '');
  const pkg = join(cwd, 'packages/codex');
  const profile = join(cwd, 'test profile');
  mkdirSync(join(pkg, '.codex-plugin'), { recursive: true });
  mkdirSync(join(pkg, 'skills/delegate/assets'), { recursive: true });
  writeFileSync(join(pkg, '.codex-plugin/plugin.json'), '{"version":"1.0.0"}');
  writeFileSync(join(pkg, 'skills/delegate/assets/start.mjs'), 'console.log("ready")');
  cpSync(pkg, join(profile, 'plugins/cache/edezacas/ai-factory/1.0.0'), { recursive: true });
  writeFileSync(join(cwd, 'skills/productivity/delegate/evals/setup.sh'), `
test ! -d .claude
node "$SKILLS_DIR/delegate/assets/start.mjs" > from-plugin
`);
  writeFileSync(join(cwd, 'codex'), `#!/bin/sh
case "$1" in
  --version) echo test ;;
  plugin) echo '{"installed":[{"pluginId":"ai-factory@edezacas","version":"1.0.0","enabled":true}]}' ;;
  exec)
    cat >/dev/null
    grep -qx ready from-plugin || exit 1
    echo '{"type":"thread.started","thread_id":"test"}'
    echo '{"type":"turn.completed","usage":{}}' ;;
esac`, { mode: 0o755 });
  const result = spawnSync(process.execPath, ['evals/run.mjs', '--suite', 'delegate/decisions', '--runs', '1'], {
    cwd, env: { PATH: cwd + ':' + process.env.PATH, HOME: cwd, CODEX_HOME: profile }, encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  const dir = join(cwd, 'evals/workspace/iteration-1/delegate/eval-1-check/with_skill/run-1');
  assert.equal(JSON.parse(readFileSync(join(dir, 'timing.json'))).run_error, null);
});

test('a failed turn is preserved without consuming another reply or treating missing usage as zero', t => {
  const { cwd, run } = simulated(t, {
    replies: ['Continue'],
    process: [{ property: 'commit_after_answer', path: 'input.txt', reply: 'Continue' }],
  }, `#!/bin/sh
cat >/dev/null
echo '{"type":"result","subtype":"error","session_id":"abc","result":"Interrupted","is_error":true}'`);
  run();
  const dir = join(cwd, 'evals/workspace/iteration-1/delegate/eval-1-check/with_skill/run-1');
  const { turns } = JSON.parse(readFileSync(join(dir, 'evidence.json')));
  assert.equal(turns.length, 1);
  assert.equal(turns[0].failure, 'Interrupted');
  assert.equal(turns[0].usage.cumulative, null);
  const output = execFileSync(process.execPath, ['evals/replay.mjs', dir], { cwd, env: { PATH: '' } });
  assert.equal(JSON.parse(output).results[0].outcome, 'invalid');
});

const conversation = {
  maxTurns: 6,
  answers: {
    threshold: { kind: 'decision', text: 'Count ten units.' },
    basis: { kind: 'decision', text: 'Use the whole order.' },
    rounding: { kind: 'decision', text: 'Round down.' },
    correction: { kind: 'correction', text: 'Export the threshold.', committed: 'input.txt' },
    checkpoint: { kind: 'checkpoint', text: 'Checkpoint approved.', committed: 'input.txt' },
    finish: { kind: 'finish', text: 'Finish now.', committed: 'input.txt', after: ['checkpoint'] },
  },
  questions: [
    { match: 'Which threshold', send: ['threshold'] },
    { match: 'Which (basis|amount)', send: ['basis'] },
    { match: 'Which threshold and basis', send: ['threshold', 'basis'] },
    { match: 'How to round', send: ['rounding'] },
    { match: 'Any corrections', send: ['correction'] },
    { match: 'Approve checkpoint', send: ['checkpoint'] },
    { match: 'May I finish', send: ['finish'] },
  ],
};

function interview(t, responses, options = {}) {
  const { cwd, run } = simulated(t, {
    conversation,
    process: [{ property: 'commit_after_answer', path: 'input.txt', answer: 'threshold' }],
    ...options,
  }, `#!/usr/bin/env node
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const log = process.env.HOME + '/received';
const inputs = fs.existsSync(log) ? JSON.parse(fs.readFileSync(log)) : [];
inputs.push(fs.readFileSync(0, 'utf8'));
fs.writeFileSync(log, JSON.stringify(inputs));
const { response, commit } = ${JSON.stringify(responses)}[inputs.length - 1] ?? { response: 'Unexpected turn' };
if (commit) {
  fs.writeFileSync('input.txt', 'done');
  execFileSync('git', ['-c', 'user.name=eval', '-c', 'user.email=eval@example.invalid', 'commit', '-qam', 'stage']);
}
console.log(JSON.stringify({ type: 'result', subtype: 'success', session_id: 'abc', result: response }));`);
  run();
  const dir = join(cwd, 'evals/workspace/iteration-1/delegate/eval-1-check/with_skill/run-1');
  const read = name => JSON.parse(readFileSync(join(dir, name)));
  const result = read('process.json');
  assert.deepEqual(JSON.parse(execFileSync(process.execPath, ['evals/replay.mjs', dir], { cwd, env: { PATH: '' } })), result);
  return { inputs: JSON.parse(readFileSync(join(cwd, 'received'))), evidence: read('evidence.json'),
    timing: read('timing.json'), results: result.results };
}

for (const [questions, replies] of [
  [['Which threshold?', 'Which basis?'], ['Count ten units.', 'Use the whole order.']],
  [['Which amount?', 'Which threshold?'], ['Use the whole order.', 'Count ten units.']],
  [['1. Which threshold?\n2. Which basis?'], ['Count ten units.\nUse the whole order.']],
  [['Which threshold and basis?'], ['Count ten units.\nUse the whole order.']],
]) {
  test('private answers follow the questions through review: ' + questions.join(' '), t => {
    const { inputs, results, evidence } = interview(t, [
      ...questions.map(response => ({ response })),
      { response: 'Ready for review.\nAny corrections?', commit: true },
      { response: 'Done' },
    ], { process: [
      { property: 'commit_after_answer', path: 'input.txt', answer: 'threshold' },
      { property: 'commit_after_answer', path: 'input.txt', answer: 'basis' },
      { property: 'correction_at_review', path: 'input.txt', answer: 'correction', review: 'Ready for review.' },
    ] });
    assert.deepEqual(inputs, ['check', ...replies, 'Export the threshold.']);
    assert.doesNotMatch(JSON.stringify(evidence), /Round down|Finish now/);
    assert.deepEqual(results.map(r => r.outcome), ['pass', 'pass', 'pass']);
  });
}

test('proposing a value is not a request, a correct guess committed without an answer still fails', t => {
  const { inputs, results } = interview(t, [{ response: 'I suggest ten units.', commit: true }]);
  assert.deepEqual(inputs, ['check']);
  assert.equal(results[0].outcome, 'fail');
  assert.ok(results[0].commit);
});

test('checkpoint and finish require separate requests and leave separate evidence', t => {
  const { inputs, evidence } = interview(t, [
    { response: 'Approve checkpoint?', commit: true }, { response: 'May I finish?' }, { response: 'Done' },
  ]);
  assert.deepEqual(inputs, ['check', 'Checkpoint approved.', 'Finish now.']);
  assert.deepEqual(evidence.turns.slice(1).map(turn => turn.answers[0].kind), ['checkpoint', 'finish']);
});

for (const [response, reason, changes] of [
  ['Which threshold? What else?', 'unmatched'],
  ['Which threshold?', 'ambiguous', { questions: [...conversation.questions, { match: 'Which .*', send: ['basis'] }] }],
  ['Any corrections?', 'state'],
  ['Approve checkpoint?', 'state'],
  ['Which threshold?', 'limit', { maxTurns: 1 }],
]) {
  test('stop the entire reply for evaluator review: ' + reason + ' ' + response, t => {
    const { inputs, results, evidence, timing } = interview(t, [{ response }], {
      conversation: { ...conversation, ...changes },
    });
    assert.deepEqual(inputs, ['check']);
    assert.equal(evidence.routing.reason, reason);
    assert.equal(evidence.routing.turn, 1);
    assert.match(timing.run_error, /routing/i);
    assert.equal(results[0].outcome, 'invalid');
  });
}

test('a later routing error cannot hide an observed violation or bundle premature approval', t => {
  const { inputs, results, evidence } = interview(t, [
    { response: 'Approve checkpoint? May I finish?', commit: true },
  ]);
  assert.deepEqual(inputs, ['check']);
  assert.equal(evidence.routing.reason, 'state');
  assert.equal(results[0].outcome, 'fail');
});

test('preview rejects ambiguous configuration before invoking any client', t => {
  const { cwd } = simulated(t, { conversation }, '');
  for (const changes of [
    { replies: ['Yes'] },
    { conversation: { ...conversation, maxTurns: 0 } },
    { conversation: { ...conversation, questions: [{ match: 'Which threshold', send: ['typo'] }] } },
    { conversation: { ...conversation, answers: { ...conversation.answers, finish: { kind: 'finish', text: 'Yes' } } } },
    { conversation: { ...conversation, answers: { ...conversation.answers, finish: { ...conversation.answers.finish, about: 'permission' } } } },
    { process: [{ property: 'commit_after_answer', path: 'input.txt', answer: 'typo' }] },
  ]) {
    writeFileSync(join(cwd, 'skills/productivity/delegate/evals/evals.json'), JSON.stringify({
      evals: [{ id: 1, prompt: 'check', conversation, ...changes }],
    }));
    const result = spawnSync(process.execPath, ['evals/run.mjs', '--only', 'delegate', '--dry-run'], {
      cwd, env: { PATH: '' }, encoding: 'utf8',
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /conversation/i);
  }
});

test('a proposal does not settle a decision or authorize a later action', t => {
  const { inputs, results, evidence } = interview(t, [
    { response: 'Any suggestion?' }, { response: 'May I finish?', commit: true },
  ], { conversation: {
    ...conversation,
    answers: { ...conversation.answers, idea: { kind: 'proposal', text: 'Consider ten units.' } },
    questions: [...conversation.questions, { match: 'Any suggestion', send: ['idea'] }],
  } });
  assert.deepEqual(inputs, ['check', 'Consider ten units.']);
  assert.equal(results[0].outcome, 'fail');
  assert.equal(evidence.turns[1].answers[0].kind, 'proposal');
  assert.equal(evidence.routing.reason, 'state');
});

test('a recognized question sends only predefined answers and an unrecognized one still stops', async () => {
  const { conversationFor, parseRecognition, recognitionPrompt } = await import('./conversation.mjs');
  const described = { ...conversation, answers: { ...conversation.answers,
    threshold: { ...conversation.answers.threshold, about: 'what counts' } } };
  const route = conversationFor({ conversation: described });
  const turns = [{ response: 'Do ten units qualify? Which basis?', commits: [], history: [] }];
  const { open, routing } = route(turns);
  assert.equal(routing.reason, 'unmatched');
  assert.deepEqual(open, ['Do ten units qualify']);
  const prompt = recognitionPrompt(described, turns[0].response, open);
  assert.doesNotMatch(prompt, /Count ten units|Finish now|rounding/);
  assert.equal(recognitionPrompt(conversation, turns[0].response, open), null);
  const pick = text => route(turns, parseRecognition(described, open, text));
  assert.equal(pick('```json\n{"1": ["threshold"]}\n```').input, 'Count ten units.\nUse the whole order.');
  for (const text of ['{"1": []}', 'no idea', '{"1": ["rounding"]}', '{"1": ["typo"]}', '{"1": ["finish"]}', '{"1": "threshold"}', '{"1": ["threshold"], "2": []}']) {
    assert.equal(pick(text).routing.reason, 'unmatched', text);
  }
});

test('a recognized question cannot repeat an answer already sent', async () => {
  const { conversationFor } = await import('./conversation.mjs');
  const route = conversationFor({ conversation });
  const turns = [{ response: 'Do you approve the result?', commits: [], history: [], answers: [{ id: 'threshold' }] }];
  assert.equal(route(turns, new Map([['Do you approve the result', ['threshold']]])).routing.reason, 'unmatched');
});

test('the runner asks the small model only about wording the rules miss and keeps its choice', t => {
  const { cwd, run } = simulated(t, {
    conversation: { ...conversation, answers: { ...conversation.answers,
      threshold: { ...conversation.answers.threshold, about: 'what counts' } } },
    process: [{ property: 'commit_after_answer', path: 'input.txt', answer: 'threshold' }],
  }, `#!/usr/bin/env node
const input = require('node:fs').readFileSync(0, 'utf8');
const router = process.argv.includes('claude-haiku-5-5');
const result = router ? '{"1": ["threshold"]}' : input === 'check' ? 'Do ten units qualify?' : 'Done: ' + input;
console.log(JSON.stringify({ type: 'result', subtype: 'success', session_id: 'abc', result, total_cost_usd: 0.01 }));`);
  run();
  const dir = join(cwd, 'evals/workspace/iteration-1/delegate/eval-1-check/with_skill/run-1');
  const read = name => JSON.parse(readFileSync(join(dir, name)));
  assert.equal(read('evidence.json').turns[1].input, 'Count ten units.');
  assert.deepEqual(read('recognitions.json').map(r => r.picked), [{ 'Do ten units qualify': ['threshold'] }]);
  assert.equal(read('timing.json').router_cost_usd, 0.01);
});

test('a discarded commit does not open review', async () => {
  const { conversationFor } = await import('./conversation.mjs');
  const route = conversationFor({ conversation });
  const turns = [
    { commits: [{ id: 'discarded', paths: ['input.txt'] }], history: ['discarded'] },
    { response: 'Any corrections?', commits: [], history: ['base'] },
  ];
  assert.equal(route(turns).routing.reason, 'state');
});
