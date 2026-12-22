import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

export const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
export const write = (cwd, path, text) => writeFileSync(join(cwd, path), text);
export const task = (id, after = []) => ({ id, after, brief: 'Add ' + id, files: [id + '.txt'] });
export const plan = (...tasks) => ({ request: 'Add files', spec: 'Each file contains its name', tasks });

export function fixture(t, gate = 'node -v', client = 'codex') {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'job test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const original = join(root, 'original');
  mkdirSync(original);
  git(original, 'init', '-qb', 'main');
  git(original, 'config', 'user.name', 'eval');
  git(original, 'config', 'user.email', 'eval@example.invalid');
  write(original, 'user', 'base');
  if (gate) write(original, 'harness.json', JSON.stringify({ gate: [{ name: 'check', run: gate }] }));
  git(original, 'add', '.');
  git(original, 'commit', '-qm', 'base');
  const cli = join(import.meta.dirname, '../../../../packages', client, 'skills/hands-off/assets/job.mjs');
  function run(action, input, failure, cwd = original, script = cli, id = 'shop') {
    const [cmd, ...args] = Array.isArray(action) ? action : action.split(' ');
    // The verifier leaves its verdict in the file named by the packet.
    if (cmd === 'verdict' && !args.length) writeFileSync(`${original}-hands-off-${id}.verdict.json`, JSON.stringify(input));
    const r = spawnSync(process.execPath, [script, cmd, ...(cmd === 'list' ? [] : [id]), ...args], { cwd, input: JSON.stringify(input), encoding: 'utf8', env: { ...process.env, TMPDIR: root } });
    run.stderr = r.stderr;
    if (failure) {
      assert.notEqual(r.status, 0);
      assert.match(r.stderr, failure);
      return;
    }
    assert.equal(r.status, 0, r.stderr);
    const out = JSON.parse(r.stdout);
    // The review prints where it left the packet, as a verifier would open it.
    return out.packet ? JSON.parse(readFileSync(out.packet, 'utf8')) : out;
  }
  return { root, original, run };
}
