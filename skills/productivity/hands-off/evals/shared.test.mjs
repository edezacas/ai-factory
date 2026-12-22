import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const gate = run => JSON.stringify({ gate: [{ name: 'price', run }] });

function install(t, client, projectGate) {
  const root = mkdtempSync(join(tmpdir(), 'isolated-install-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const installed = join(root, 'installation');
  cpSync(new URL(`../../../../packages/${client}/skills/hands-off`, import.meta.url), installed, { recursive: true });
  const original = join(root, 'project');
  const cwd = join(root, 'linked job');
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  execFileSync('git', ['init', '-qb', 'main', original]);
  const main = (...args) => execFileSync('git', args, { cwd: original, encoding: 'utf8' }).trim();
  main('config', 'user.name', 'eval');
  main('config', 'user.email', 'eval@example.invalid');
  writeFileSync(join(original, 'price'), '1016');
  if (projectGate) writeFileSync(join(original, 'harness.json'), gate(projectGate));
  main('add', '.');
  main('commit', '-qm', 'base');
  const head = main('rev-parse', 'HEAD');
  main('worktree', 'add', '-qb', 'discount', cwd, head);
  const task = join(root, 'private task.md');
  const harness = join(root, 'private harness.json');
  writeFileSync(task, '## Files\n- `price`\n');
  writeFileSync(harness, gate('test "$(cat price)" = 915'));
  const write = (file, text) => writeFileSync(join(cwd, file), text);
  const run = (...args) => spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
  const asset = file => join(installed, 'assets', file);
  const close = (extra = '') => run('--input-type=module', '-e', `
    import { checkedCommit } from '${pathToFileURL(asset('checked.mjs'))}';
    import { writeFileSync } from 'node:fs';
    const options = JSON.parse(process.argv[1]);
    const commit = checkedCommit({ ...options, beforeCommit(tree) {
      writeFileSync(process.argv[2], tree);
      ${extra}
    } });
    console.log(commit);
  `, JSON.stringify({ task, head, harness, message: 'Apply discount' }), join(root, 'intent'));
  const intent = () => readFileSync(join(root, 'intent'), 'utf8');
  return { close, git, head, intent, write, cwd, check: () => run('--input-type=module', '-e', `
    import { gate } from '${pathToFileURL(asset('gate.mjs'))}';
    gate(process.argv[1], process.cwd());
  `, harness) };
}

for (const client of ['claude-code', 'codex']) {
  test(`${client} hands-off alone can check and commit in a linked worktree`, t => {
    const p = install(t, client);
    assert.equal(p.check().status, 1);
    const rejected = p.close();
    assert.equal(rejected.status, 1);
    assert.match(rejected.stderr, /FAIL at price/);
    p.write('price', '915');
    p.write('other', 'unrelated');
    const outside = p.close();
    assert.equal(outside.status, 1);
    assert.match(outside.stderr, /other/);
    assert.equal(p.git('rev-parse', 'HEAD'), p.head);
    assert.equal(p.git('diff', '--cached'), '');
    p.git('clean', '-f', '--', 'other');
    const done = p.close();
    assert.equal(done.status, 0, done.stdout + done.stderr);
    assert.equal(done.stdout.trim().split('\n').at(-1), p.git('rev-parse', 'HEAD'));
    assert.equal(p.git('rev-parse', 'HEAD^'), p.head);
    assert.equal(p.git('rev-parse', 'HEAD^{tree}'), p.intent());
    assert.equal(p.git('show', 'HEAD:price'), '915');
    assert.equal(p.git('status', '--porcelain'), '');
    assert.equal(existsSync(join(p.cwd, '.harness')), false);
  });
}

test('the project gate takes precedence over a passing private harness', t => {
  const p = install(t, 'codex', 'exit 1');
  p.write('price', '915');
  assert.equal(p.check().status, 1);
  const result = p.close();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /FAIL at price/);
  assert.equal(p.git('rev-parse', 'HEAD'), p.head);
});

for (const when of ['during the gate', 'after recording the checked tree']) {
  test(`an allowed edit ${when} invalidates the checks without changing the index`, t => {
    const during = when === 'during the gate';
    const p = install(t, 'codex', during ? 'echo 916 > price' : undefined);
    p.write('price', '915');
    p.git('add', 'price');
    const result = p.close(during ? '' : 'writeFileSync("price", "916");');
    assert.equal(result.status, 1);
    assert.match(result.stderr, /changed/);
    assert.equal(p.git('rev-parse', 'HEAD'), p.head);
    assert.equal(p.git('show', ':price'), '915');
  });
}

test('an empty project gate cannot stand in for verification', t => {
  const p = install(t, 'codex');
  p.write('harness.json', '{"gate":[]}');
  assert.notEqual(p.check().status, 0);
});
