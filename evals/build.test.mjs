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

test('a new review section fails the build until someone decides whether hands-off needs it', t => {
  const { run, edit } = checkout(t);
  edit('review-change', text => text.replace('## Verdict', '## Security\n\nCheck permissions.\n\n## Verdict'));
  assert.throws(() => run('scripts/build.mjs', 'codex'), error => /review-change[^]*Security/.test(error.stderr));
});

test('headings inside a code block neither cut the review criteria nor count as sections', t => {
  const { cwd, run, edit } = checkout(t);
  edit('review-change', text => text
    .replace('## Who reviews', '## Who reviews\n\n```\n## Evidence\nDispatch probe.\n```')
    .replace('## Verdict', '## Verdict\n\n```\n## Report\n```\n\nVerdict probe.'));
  run('scripts/build.mjs', 'codex');
  const verifier = readFileSync(join(cwd, 'packages/codex/skills/hands-off/references/verifier.md'), 'utf8');
  assert.match(verifier, /Verdict probe/);
  assert.doesNotMatch(verifier, /Dispatch probe/);
});

test('changing the rules of a supervised role leaves the hands-off roles alone', t => {
  const { cwd, run } = checkout(t);
  const read = role => readFileSync(join(cwd, 'packages/codex/skills/hands-off/references', role + '.md'), 'utf8');
  run('scripts/build.mjs', 'codex');
  const before = ['implementer', 'verifier'].map(read);
  const file = join(cwd, 'roles/catalog.json');
  const { implementer, verifier } = JSON.parse(readFileSync(file, 'utf8'));
  implementer.skills.push('ask-me');
  writeFileSync(file, JSON.stringify({ implementer, verifier: { ...verifier, skills: [] } }));
  run('scripts/build.mjs', 'codex');
  assert.deepEqual(['implementer', 'verifier'].map(read), before);
});

test('the models of a client reach its agents, both workflows and the skill that changes them from one file', t => {
  const { cwd, run } = checkout(t);
  const models = join(cwd, 'clients/claude-code/ai-factory-models.md');
  const lines = '- implementer: haiku low\n- verifier: opus\n';
  writeFileSync(models, lines);
  run('scripts/build.mjs', 'claude-code');
  const read = path => readFileSync(join(cwd, 'packages/claude-code', path), 'utf8');
  for (const workflow of ['delegate', 'hands-off'])
    assert.ok(read('skills/' + workflow + '/references/dispatch.md').endsWith(lines));
  assert.equal(read('skills/models/references/models.md'), lines);
  assert.match(read('agents/implementer.md'), /^model: haiku\neffort: low$/m);
  assert.match(read('agents/verifier.md'), /^model: opus\ntools:/m);

  writeFileSync(models, '- implementer: haiku\n');
  assert.throws(() => run('scripts/build.mjs', 'claude-code'), /No model for verifier/);
});
