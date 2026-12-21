import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

for (const client of ['claude-code', 'codex']) {
  for (const name of ['hands-off', 'delegate']) {
    test(`export only ${name} for ${client} without the other workflow`, t => {
      const root = mkdtempSync(join(tmpdir(), 'export-'));
      t.after(() => rmSync(root, { recursive: true, force: true }));
      const source = join(root, 'source');
      const skill = join(root, 'standalone skill');
      const skills = `packages/${client}/skills`;
      const companions = name === 'delegate' ? ['ask-me', 'write-why', 'tdd', 'code-design', 'review-change'] : [];
      for (const path of ['scripts/standalone.mjs', ...(companions.length ? ['roles'] : []),
        ...[name, ...companions].map(skill => join(skills, skill))]) {
        cpSync(new URL('../' + path, import.meta.url), join(source, path), { recursive: true });
      }
      const build = () => execFileSync(process.execPath, [join(source, 'scripts/standalone.mjs'), client, name, skill], { stdio: 'pipe' });
      build();
      const entry = join(skill, 'SKILL.md');
      assert.deepEqual(readFileSync(entry), readFileSync(join(source, skills, name, 'SKILL.md')));
      rmSync(source, { recursive: true });
      const files = readdirSync(skill, { recursive: true });
      assert.deepEqual(files.filter(path => path.endsWith('SKILL.md')), ['SKILL.md']);
      const cwd = join(root, 'project');
      execFileSync('git', ['init', '-qb', 'main', cwd]);
      writeFileSync(join(cwd, 'harness.json'), '{"gate":[{"name":"test","run":"node --version"}]}');
      execFileSync('git', ['add', '.'], { cwd });
      execFileSync('git', ['-c', 'user.name=eval', '-c', 'user.email=a@example.invalid', 'commit', '-qm', 'base'], { cwd });
      const run = (asset, ...args) => execFileSync(process.execPath, [join(skill, 'assets', asset), ...args], { cwd, encoding: 'utf8', stdio: 'pipe' });
      if (name === 'hands-off') {
        run('job.mjs', 'start', 'shop');
        assert.equal(JSON.parse(run('job.mjs', 'baseline', 'shop')).baseline, 'pass');
      } else {
        for (const ref of ['ask-me', 'write-why', 'implementer', 'verifier', 'dispatch'])
          assert.ok(files.includes(join('references', ref + '.md')), ref);
        assert.match(run('start.mjs'), /gate: pass/);
      }
    });
  }
}

test('standalone export refuses an existing destination', t => {
  const root = mkdtempSync(join(tmpdir(), 'existing-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, 'SKILL.md'), 'local');
  const script = join(import.meta.dirname, '../scripts/standalone.mjs');
  assert.throws(() => execFileSync(process.execPath, [script, 'codex', 'hands-off', root], { stdio: 'pipe' }),
    error => /exist/i.test(error.stderr));
  assert.deepEqual(readdirSync(root), ['SKILL.md']);
  assert.equal(readFileSync(join(root, 'SKILL.md'), 'utf8'), 'local');
});

test('a missing companion leaves no partial standalone export', t => {
  const root = mkdtempSync(join(tmpdir(), 'incomplete-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const source = join(root, 'source');
  for (const path of ['scripts/standalone.mjs', 'packages/codex/skills/delegate']) {
    cpSync(new URL('../' + path, import.meta.url), join(source, path), { recursive: true });
  }
  const script = join(source, 'scripts/standalone.mjs');
  assert.throws(() => execFileSync(process.execPath, [script, 'codex', 'delegate', join(root, 'export')], { stdio: 'pipe' }),
    error => /ask-me/.test(error.stderr));
  assert.deepEqual(readdirSync(root), ['source']);
});
