import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function checkout(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'role build-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  for (const path of ['scripts', 'clients', 'roles', 'skills', 'package.json'])
    cpSync(new URL('../' + path, import.meta.url), join(cwd, path), { recursive: true });
  const run = (...args) => execFileSync(process.execPath, args, { cwd, stdio: 'pipe' });
  const edit = (name, change) => {
    const file = join(cwd, 'skills/engineering', name, 'SKILL.md');
    writeFileSync(file, change(readFileSync(file, 'utf8')));
  };
  return { cwd, run, edit };
}

test('engineering changes reach the right hands-off roles in both standalone packages', t => {
  const { cwd, run, edit } = checkout(t);
  run('scripts/build.mjs');
  edit('tdd', text => text + '\nTest probe.\n');
  edit('code-design', text => text + '\nDesign probe.\n');
  edit('review-change', text => text
    .replace('## Who reviews', '## Who reviews\n\nDispatch probe.')
    .replace('## Evidence', '## Evidence\n\nEvidence probe.')
    .replace('## Past the diff', '## Past the diff\n\nCaller probe.')
    .replace('## Verdict', '## Verdict\n\nVerdict probe.')
    .replace('## Report', '## Report\n\nMarkdown probe.'));
  run('scripts/build.mjs');
  run('scripts/build.mjs', '--check');
  for (const client of ['claude-code', 'codex']) {
    for (const workflow of ['hands-off', 'delegate'])
      run('scripts/standalone.mjs', client, workflow, client + '-' + workflow);
    const read = (workflow, role) => readFileSync(join(cwd, client + '-' + workflow, 'references', role + '.md'), 'utf8');
    const implementer = read('hands-off', 'implementer');
    const verifier = read('hands-off', 'verifier');
    assert.match(implementer, /Test probe/);
    assert.match(implementer, /Design probe/);
    assert.doesNotMatch(implementer, /Evidence probe/);
    for (const probe of ['Evidence probe', 'Caller probe', 'Verdict probe'])
      assert.ok(verifier.includes(probe), probe);
    assert.doesNotMatch(verifier, /Dispatch probe|Markdown probe|Test probe|Design probe/);
    assert.equal(JSON.parse(verifier.split('```json')[1].split('```')[0]).verdict, 'pass');
    assert.match(read('delegate', 'verifier'), /Markdown probe/);
  }
});

test('a missing review boundary fails the build before replacing the package', t => {
  const { cwd, run, edit } = checkout(t);
  run('scripts/build.mjs', 'codex');
  const verifier = join(cwd, 'packages/codex/skills/hands-off/references/verifier.md');
  const before = readFileSync(verifier);
  edit('review-change', text => text.replace('## Report', '## User report'));
  assert.throws(() => run('scripts/build.mjs', 'codex'), error => /review-change/.test(error.stderr));
  assert.deepEqual(readFileSync(verifier), before);
});
