import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, cpSync, rmSync, existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// A preview needs neither an installed client nor a built package.
function sandbox(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'eval-preview-'));
  t.after(() => rmSync(cwd, { force: true, recursive: true }));
  for (const file of ['evals/run.mjs', 'evals/lib.mjs', 'evals/clients', 'skills']) {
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

test('offline CLI records separate timings, judge usage and individual checks', t => {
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
    evals: [{ id: 1, prompt: 'check', assertions: ['OK'], checks: ['shared', { name: 'fails', run: 'exit 1' }] }],
  }));
  write('claude', `#!/bin/sh
cat >/dev/null
case "$*" in
  *--no-session-persistence*) echo '{"type":"result","subtype":"success","result":"{\\"assertion_results\\":[{\\"text\\":\\"OK\\",\\"passed\\":true}]}","modelUsage":{"judge":{"inputTokens":5,"outputTokens":2,"cacheReadInputTokens":0,"cacheCreationInputTokens":0,"costUSD":0.1}},"total_cost_usd":0.1}' ;;
  *) echo '{"type":"result","subtype":"success","session_id":"abc","result":"OK","total_cost_usd":0.2}' ;;
esac`);
  for (const grade of [false, true]) {
    const result = spawnSync(process.execPath, ['evals/run.mjs', '--suite', 'delegate/decisions', '--client', 'claude',
      '--also', '', '--permission-mode', 'dontAsk', '--runs', '1', ...(grade ? ['--grade'] : [])], {
      cwd, env: { PATH: cwd + ':' + process.env.PATH, HOME: cwd }, encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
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
