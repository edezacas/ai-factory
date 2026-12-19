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
  assert.match(stdout, /delegate #5 .*3 checks/);
  assert.match(stdout, /delegate #25 .*1 checks/);
  assert.match(stdout, /delegate #26 .*2 checks/);
  assert.match(stdout, /excluded.*suite/);
  assert.match(stdout, /9 agent runs/);
});

test('overrides narrow the suite and can opt into a judge', t => {
  const { status, stdout, stderr } = preview(t, '--suite', 'delegate/decisions', '--client', 'claude',
    '--model', 'chosen', '--grade', '--judge-model', 'judge-model', '--runs', '1', '--jobs', '2', '--id', '25');
  assert.equal(status, 0, stderr);
  assert.match(stdout, /claude .*chosen .*judge judge-model.*runs: 1 .*jobs: 2/);
  assert.match(stdout, /also: tdd,code-design,write-why/);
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
