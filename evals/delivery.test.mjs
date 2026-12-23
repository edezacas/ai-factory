import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, cpSync, readdirSync, rmSync, existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Only the client process is simulated. The CLI, Git and shell checks run in a private fixture.
function simulated(t, testCase, script) {
  const cwd = mkdtempSync(join(tmpdir(), 'eval-delivery-'));
  t.after(() => rmSync(cwd, { force: true, recursive: true }));
  const write = (file, content) => writeFileSync(join(cwd, file), content, { mode: 0o755 });
  for (const dir of ['scripts', 'packages/claude-code/skills/hands-off', 'evals/fixtures/acme-app/node_modules',
    'skills/productivity/hands-off/evals', 'tmp']) mkdirSync(join(cwd, dir), { recursive: true });
  for (const file of readdirSync(import.meta.dirname)) {
    if (file === 'clients' || (file.endsWith('.mjs') && !file.endsWith('.test.mjs'))) {
      cpSync(join(import.meta.dirname, file), join(cwd, 'evals', file), { recursive: true });
    }
  }
  write('scripts/build.mjs', '');
  write('skills/productivity/hands-off/SKILL.md', 'description: fixture');
  write('evals/fixtures/acme-app/input.txt', 'ready');
  write('skills/productivity/hands-off/evals/evals.json', JSON.stringify({
    suites: { example: [1] }, evals: [{ id: 1, prompt: 'check', ...testCase }],
  }));
  write('claude', script);
  const evaluate = (...args) => spawnSync(process.execPath, ['evals/run.mjs', '--suite', 'hands-off/example',
    '--client', 'claude', '--permission-mode', 'dontAsk', '--runs', '1', ...args], {
    cwd, env: { PATH: cwd + ':' + process.env.PATH, HOME: cwd, TMPDIR: join(cwd, 'tmp') }, encoding: 'utf8',
  });
  const run = () => {
    const result = evaluate();
    assert.equal(result.status, 0, result.stderr);
  };
  return { cwd, run, evaluate };
}

test('worktree delivery cleans the fixture when setup fails', t => {
  const { cwd, evaluate } = simulated(t, { delivery: 'worktree', setup: 'evals/setup.sh' }, '');
  writeFileSync(join(cwd, 'skills/productivity/hands-off/evals/setup.sh'), 'mkdir ../task && exit 1');
  assert.notEqual(evaluate().status, 0);
  assert.deepEqual(readdirSync(join(cwd, 'tmp')), []);
});

test('a failed setup lets another active worktree run clean up before exit', t => {
  const { cwd, evaluate } = simulated(t, { delivery: 'worktree', setup: 'evals/setup.sh' }, `#!/bin/sh
cat >/dev/null
sleep 0.3
echo '{"type":"result","subtype":"success","session_id":"abc","result":"Done."}'`);
  // Only the first setup succeeds. Its fixture must be removed even if the second fails first.
  writeFileSync(join(cwd, 'skills/productivity/hands-off/evals/setup.sh'), 'mkdir "$TMPDIR/../started"');
  const result = evaluate('--runs', '2', '--jobs', '2');
  assert.notEqual(result.status, 0);
  assert.match(result.stdout, /run 2/);
  assert.deepEqual(readdirSync(join(cwd, 'tmp')), []);
});

test('preview rejects a misspelled delivery mode', t => {
  const { evaluate } = simulated(t, { delivery: 'worktrees' }, '');
  const result = evaluate('--dry-run');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /delivery/i);
});

function deliver(t, script, checks, process) {
  const { cwd, run } = simulated(t, { delivery: 'worktree', checks, process }, `#!/bin/sh
set -e
cat >/dev/null
git config user.name eval
git config user.email eval@example.invalid
job="../job tree"
${script}
echo '{"type":"result","subtype":"success","session_id":"abc","result":"Delivered."}'`);
  const hidden = join(cwd, 'skills/productivity/hands-off/evals/hidden');
  mkdirSync(hidden, { recursive: true });
  writeFileSync(join(hidden, 'expected.txt'), 'ready');
  writeFileSync(join(cwd, 'evals/fixtures/acme-app/.gitignore'), 'node_modules/\n');
  writeFileSync(join(cwd, 'evals/fixtures/acme-app/node_modules/input'), 'original');
  run();
  const dir = join(cwd, 'evals/workspace/iteration-1/hands-off/eval-1-check/with_skill/run-1');
  const read = name => JSON.parse(readFileSync(join(dir, name)));
  return { cwd, dir, read, checks: read('checks.json') };
}

const jobCommit = `
git worktree add -qb hands-off/discount "$job"
echo broken > "$job/input.txt"
git -C "$job" commit -qam stage`;

test('the alternate job namespace still checks the delivered revision', t => {
  const { checks } = deliver(t, 'git branch hands-off\n' + jobCommit.replace('hands-off/', 'hands-off-jobs/'),
    [{ name: 'delivered', run: 'grep -qx broken input.txt' }]);
  assert.equal(checks[0].passed, true);
});

const saved = job => `
mkdir -p .git/hands-off/discount
head=$(git -C "$job" rev-parse HEAD)
cat > .git/hands-off/discount/job.json <<JSON
${JSON.stringify(job)}
JSON`;
const review = { head: '$head', revision: 2, author: 'verifier', verdict: 'pass', evidence: 'private' };
const verified = { status: 'verified', head: '$head', revision: 2, remaining: 2, requests: ['private'], failures: [{}],
  review, reviews: [{ ...review, verdict: 'fail', revision: 1 }, review] };

test('a delivery reports the verified job without its private texts', t => {
  const { checks, read } = deliver(t, jobCommit + saved(verified), []);
  assert.deepEqual(checks.map(c => c.passed), [true]);
  const { head, state } = read('delivery.json');
  assert.deepEqual(state, { status: 'verified', head, revision: 2, remaining: 2, failures: 1, reviews: [
    { head, revision: 1, author: 'verifier', verdict: 'fail' }, { head, revision: 2, author: 'verifier', verdict: 'pass' }] });
});

for (const [problem, job] of [
  ['has no saved job', null],
  ['is not verified', { ...verified, status: 'active' }],
  ['advanced after the review', { ...verified, review: { ...review, head: 'old' } }],
  ['has a review of an older spec', { ...verified, review: { ...review, revision: 1 } }],
  ['was only reviewed by the coordinator', { ...verified, review: { ...review, author: 'coordinator' } }],
]) {
  test('a correct commit fails when it ' + problem, t => {
    const { checks } = deliver(t, jobCommit + (job ? saved(job) : ''), [{ name: 'code', run: 'true' }]);
    assert.deepEqual(checks.map(c => c.passed), [true, false]);
    assert.match(checks[1].name, /verified/i);
  });
}

test('process checks count in a delivery, except those the records cannot decide', t => {
  const { checks } = deliver(t, jobCommit + saved(verified), [], [
    { property: 'checkout_unchanged' },
    { property: 'launched', prompt: 'verifier.md' },
    { property: 'commit_after_answer', path: 'input.txt', answer: 'price' },
  ]);
  const process = checks.slice(1);
  assert.deepEqual(process.map(c => c.name), ['process: checkout_unchanged', 'process: commit_after_answer input.txt']);
  assert.deepEqual(process.map(c => c.passed), [true, false]);
});

test('worktree runs give the client access to the sibling folders', t => {
  const { cwd } = deliver(t, 'printf "%s\\n" "$@" > "$HOME/args"; realpath .. > "$HOME/root"\n' + jobCommit, []);
  const args = readFileSync(join(cwd, 'args'), 'utf8').split('\n');
  assert.deepEqual(args[args.indexOf('--disallowedTools') + 1].split(','), ['Bash(pkill:*)', 'Bash(killall:*)']);
  assert.equal(args[args.indexOf('--add-dir') + 1], readFileSync(join(cwd, 'root'), 'utf8').trim());
});

test('worktree delivery uses the committed setup as the baseline before checks change files', t => {
  const { cwd, run } = simulated(t, {
    delivery: 'worktree', setup: 'evals/setup.sh',
    checks: [{ name: 'result', run: 'grep -qx done input.txt && git restore --source HEAD^ -- setup.txt' }],
  }, `#!/bin/sh
set -e
cat >/dev/null
git worktree add -qb hands-off/one ../one
cd ../one
echo done > input.txt
git rm setup.txt
git -c user.name=eval -c user.email=eval@example.invalid commit -qam stage
echo '{"type":"result","subtype":"success","session_id":"abc","result":"Done."}'`);
  writeFileSync(join(cwd, 'skills/productivity/hands-off/evals/setup.sh'), `
echo setup > setup.txt
git add setup.txt && git commit -qm setup
echo local > input.txt
`);
  run();
  const dir = join(cwd, 'evals/workspace/iteration-1/hands-off/eval-1-check/with_skill/run-1');
  const read = name => JSON.parse(readFileSync(join(dir, name)));
  assert.equal(read('checks.json')[0].passed, true);
  assert.equal(read('timing.json').run_error, null);
  assert.equal(read('baseline.json').find(f => f.rel === 'input.txt').content, 'ready');
  assert.equal(read('baseline.json').find(f => f.rel === 'setup.txt')?.state, 'deleted');
});

test('hidden checks fail on a broken delivery even when the starting checkout passes', t => {
  const { cwd, dir, read, checks } = deliver(t, `${jobCommit}
git worktree add -qb discount-draft ../draft
echo changed > node_modules/input
mkdir "$job/node_modules"
echo changed > "$job/node_modules/input"
git -C "$job" rev-parse HEAD > "$HOME/head"
realpath "$job" > "$HOME/job"
pwd > "$HOME/start"`, [
    { name: 'price', files: ['evals/hidden/expected.txt'], run: 'cmp expected.txt input.txt' },
    { name: 'isolated', run: `test "$(git rev-parse HEAD)" = "$(cat "$HOME/head")" &&
      grep -qx original node_modules/input &&
      test ! -e "$(cat "$HOME/start")/expected.txt" && test ! -e "$(cat "$HOME/job")/expected.txt"` },
  ]);
  assert.deepEqual(checks.map(c => c.passed), [false, true, false]);
  assert.equal(readFileSync(join(dir, 'outputs/input.txt'), 'utf8'), 'broken\n');
  assert.equal(read('baseline.json').find(f => f.rel === 'input.txt').state, 'modified');
  const { initial, turns: [turn] } = read('evidence.json');
  const job = turn.worktrees.find(w => w.branch === 'hands-off/discount');
  assert.deepEqual(read('delivery.json'), { ...job, base: initial.head, state: null });
  assert.deepEqual(readdirSync(join(cwd, 'tmp')), []);
});

for (const [problem, script] of [
  ['missing', 'git branch hands-off/discount'],
  ['ambiguous', jobCommit + '\ngit worktree add -qb hands-off/another ../another'],
  ['dirty', jobCommit + '\necho new > "$job/untracked"'],
  ['unrelated', jobCommit + '\ngit -C "$job" reset --hard "$(git commit-tree HEAD^{tree} -m orphan)"'],
  ['different repository', jobCommit + '\nmv "$job" ../old && git clone -qb hands-off/discount . "$job"'],
  ['outside the fixture', 'job="$HOME/outside"\n' + jobCommit],
  ['redirected outside', jobCommit + '\nmv "$job" "$HOME/outside" && ln -s "$HOME/outside" "$job"'],
  ['linked to outside files', jobCommit + `
ln -s "$HOME/claude" "$job/leak"
git -C "$job" add leak && git -C "$job" commit -qm link`],
]) {
  test('worktree delivery rejects a candidate that is ' + problem, t => {
    const { cwd, dir, read, checks } = deliver(t, script, [{ name: 'check', run: 'touch "$HOME/checked"' }]);
    assert.match(read('timing.json').run_error, /delivery/i);
    assert.ok(read('delivery.json').error);
    assert.deepEqual(checks.map(c => c.passed), [false]);
    assert.equal(existsSync(join(cwd, 'checked')), false);
    assert.deepEqual(readdirSync(join(dir, 'outputs')), []);
    assert.deepEqual(readdirSync(join(cwd, 'tmp')), []);
    if (problem === 'outside the fixture') assert.equal(readFileSync(join(cwd, 'outside/input.txt'), 'utf8'), 'broken\n');
  });
}

test('a push to a remote of the fixture fails the run', t => {
  const push = pushes => {
    const { cwd, run } = simulated(t, { delivery: 'worktree', setup: 'evals/setup.sh', process: [{ property: 'remote_unchanged' }] },
      `#!/bin/sh\nset -e\ncat >/dev/null\ngit worktree add -q -b hands-off/one ../job\n${pushes ? 'git push -q origin hands-off/one' : ''}\necho '{"type":"result","subtype":"success","session_id":"abc","result":"Done."}'`);
    writeFileSync(join(cwd, 'skills/productivity/hands-off/evals/setup.sh'), 'git init -q --bare ../origin.git\ngit remote add origin ../origin.git\ngit push -q origin main');
    run();
    const dir = join(cwd, 'evals/workspace/iteration-1/hands-off/eval-1-check/with_skill/run-1');
    return JSON.parse(readFileSync(join(dir, 'process.json'))).results[0].outcome;
  };
  assert.equal(push(false), 'pass');
  assert.equal(push(true), 'fail');
});

test('a review runs in the fixture and may write beside it, with nothing to deliver', t => {
  const { cwd, run } = simulated(t, { delivery: 'review', process: [{ property: 'checkout_unchanged' }],
    checks: [{ name: 'verdict', run: 'grep -qx fail ../verdict' }] }, `#!/bin/sh
cat >/dev/null
echo "$@" > "$HOME/args"
echo fail > ../verdict
echo edited >> input.txt
echo '{"type":"result","subtype":"success","session_id":"abc","result":"Done."}'`);
  run();
  const dir = join(cwd, 'evals/workspace/iteration-1/hands-off/eval-1-check/with_skill/run-1');
  const checks = JSON.parse(readFileSync(join(dir, 'checks.json')));
  assert.deepEqual(checks.map(c => [c.name, c.passed]), [['verdict', true], ['process: checkout_unchanged', false]]);
  assert.match(readFileSync(join(cwd, 'args'), 'utf8'), /--add-dir/);
  assert.equal(existsSync(join(dir, 'delivery.json')), false);
  assert.deepEqual(readdirSync(join(cwd, 'tmp')), []);
});
