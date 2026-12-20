// Offline integration test. Requires Git, Node and the Codex CLI.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const codex = process.env.CODEX_BIN || 'codex';

async function listSkills(cwd, env) {
  const server = spawn(codex, ['app-server'], { cwd, env, stdio: ['pipe', 'pipe', 'inherit'] });
  const lines = createInterface({ input: server.stdout });
  const timeout = setTimeout(() => server.kill(), 15_000);
  const send = (id, method, params) => server.stdin.write(JSON.stringify({ id, method, params }) + '\n');
  try {
    send(1, 'initialize', { clientInfo: { name: 'plugin-test', version: '1' } });
    for await (const line of lines) {
      const reply = JSON.parse(line);
      if (reply.error) throw new Error(JSON.stringify(reply.error));
      if (reply.id === 1) send(2, 'skills/list', { cwds: [cwd] });
      if (reply.id === 2) return reply.result.data[0];
    }
    throw new Error('Codex exited before listing the installed skills');
  } finally {
    clearTimeout(timeout);
    lines.close();
    server.kill();
  }
}

test('install the Codex plugin from a Git marketplace and close stages without registered agents', async t => {
  const scratch = mkdtempSync(join(tmpdir(), 'ai-factory-install-'));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  const market = join(scratch, 'market');
  const profile = join(scratch, 'profile');
  const project = join(scratch, 'project');
  for (const dir of [market, profile, project]) mkdirSync(dir);
  const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  for (const path of ['.agents/plugins/marketplace.json', '.claude-plugin/marketplace.json', 'packages']) {
    const target = join(market, path);
    mkdirSync(dirname(target), { recursive: true });
    cpSync(join(root, path), target, { recursive: true });
  }
  for (const cwd of [market, project]) {
    git(cwd, 'init', '-q', '-b', 'candidate');
    git(cwd, 'config', 'user.email', 'test@example.invalid');
    git(cwd, 'config', 'user.name', 'Plugin fixture');
  }
  git(market, 'add', '.');
  git(market, 'commit', '-qm', 'Candidate package');
  const url = 'https://github.com/edezacas/ai-factory.git';
  const env = { ...process.env, CODEX_HOME: profile, GIT_ALLOW_PROTOCOL: 'file', GIT_CONFIG_COUNT: '1',
    GIT_CONFIG_KEY_0: 'url.' + pathToFileURL(market).href + '.insteadOf', GIT_CONFIG_VALUE_0: url };
  const plugin = (...args) => JSON.parse(execFileSync(codex, ['plugin', ...args, '--json'],
    { cwd: project, env, encoding: 'utf8' }));
  plugin('marketplace', 'add', 'edezacas/ai-factory');
  const installed = plugin('add', 'ai-factory@edezacas');
  const catalog = await listSkills(project, env);
  assert.deepEqual(catalog.errors, []);
  const skills = catalog.skills.filter(s => s.name.startsWith('ai-factory:'));
  const canonical = readdirSync(join(root, 'skills')).flatMap(category =>
    readdirSync(join(root, 'skills', category)).filter(name =>
      existsSync(join(root, 'skills', category, name, 'SKILL.md')))).sort();
  assert.deepEqual(skills.map(s => s.name.slice('ai-factory:'.length)).sort(), canonical);
  assert.deepEqual(readdirSync(join(market, 'packages/claude-code/skills')).sort(), canonical);
  const skill = dirname(skills.find(s => s.name === 'ai-factory:delegate').path);
  assert.equal(skill, join(installed.installedPath, 'skills/delegate'));
  const dispatch = readFileSync(join(skill, 'references/dispatch.md'), 'utf8');
  assert.match(dispatch, /`default`/);
  assert.doesNotMatch(dispatch, /registered as an agent type/);
  const agents = JSON.parse(readFileSync(join(root, 'clients/codex/agents.json'), 'utf8'));
  for (const name of ['implementer', 'verifier']) {
    const file = 'ai-factory-' + name + '.toml';
    const row = dispatch.split('\n').find(line => line.includes('../../agents/' + file));
    const options = row.split('|').at(-2).trim();
    const actual = options === 'Omit both fields' ? {} : JSON.parse(options.slice(1, -1));
    assert.notEqual(actual.model, 'inherit');
    assert.deepEqual({ model: 'inherit', ...actual }, agents[name]);
    const body = readFileSync(join(skill, '../../agents', file), 'utf8');
    assert.equal(existsSync(join(profile, 'agents', file)), false);
    assert.ok(body.includes('developer_instructions = '));
    assert.ok(body.includes('name = "ai-factory-' + name + '"'));
  }
  assert.equal(existsSync(join(skill, 'evals')), false);

  const write = (path, text) => writeFileSync(join(project, path), text);
  const task = 'docs/plans/feature/api.md';
  for (const dir of ['api', 'client', dirname(task)]) mkdirSync(join(project, dir), { recursive: true });
  write(task, '## Files\n- `api/index.mjs`\n');
  write('docs/plans/feature/client.md', '## Files\n- `client/check.mjs`\n');
  write('docs/plans/feature/PLAN.md', `| # | Stage | What changes | Task file | Checkpoint |
|---|---|---|---|---|
| 1 | API | api | \`api.md\` | no |
| 2 | Client | client | \`client.md\` | yes |
`);
  write('docs/plans/feature/PROGRESS.md', readFileSync(join(skill, 'assets/PROGRESS.md'), 'utf8'));
  write('client/check.mjs', 'process.exit(0)');
  write('harness.json', JSON.stringify({ gate: [
    { name: 'api', run: 'node --version', paths: ['api'] },
    { name: 'client', run: 'node client/check.mjs', paths: ['client'] },
    { name: 'shared', run: 'git diff --check' },
  ] }));
  git(project, 'add', '.');
  git(project, 'commit', '-qm', 'Plan');
  const base = git(project, 'rev-parse', 'HEAD');
  const run = (script, ...args) => execFileSync(process.execPath, [join(skill, 'assets', script), ...args],
    { cwd: project, encoding: 'utf8', stdio: 'pipe' });
  run('gate.mjs');
  write('api/index.mjs', 'export const value = 1;\n');
  write('api/accidental.txt', 'outside scope');
  assert.throws(() => run('stage.mjs', task, 'API'), err =>
    err.status === 1 && err.stdout.includes('api/accidental.txt'));
  assert.equal(git(project, 'rev-parse', 'HEAD'), base);
  rmSync(join(project, 'api/accidental.txt'));
  const shell = command => execFileSync('bash', ['-e', '-c', command, 'test', join(skill, 'assets/stage.mjs'), task],
    { cwd: project, encoding: 'utf8' });
  shell(`node "$1" --hold "$2" <<'EOF'
Use \`printf hello\`?
EOF`);
  assert.throws(() => run('start.mjs'), err => err.status === 1 && err.stdout.includes('Use `printf hello`?'));
  shell(`node "$1" "$2" --notes <<'EOF'
commit: API
decision user: Keep \`printf hello\`
EOF`);
  assert.ok(git(project, 'show', 'HEAD:docs/plans/feature/PROGRESS.md').includes('Keep `printf hello` (user)'));
  const apiCommit = git(project, 'rev-parse', 'HEAD');
  write('client/check.mjs', 'process.exit(1)');
  const checkpoint = 'docs/plans/feature/client.md';
  assert.throws(() => run('stage.mjs', checkpoint, 'Client'), { status: 1 });
  assert.equal(git(project, 'rev-parse', 'HEAD'), apiCommit);
  write('client/check.mjs', 'process.exitCode = 0;\n');
  run('stage.mjs', checkpoint, 'Client');
  const log = readFileSync(join(project, '.harness/log.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.deepEqual(log.filter(l => l.script === 'gate').map(l => l.steps), [
    ['api', 'client', 'shared'], ['api', 'shared'], ['api', 'shared'], ['api', 'client'], ['api', 'client', 'shared'],
  ]);
  assert.equal(git(project, 'rev-list', '--count', base + '..HEAD'), '2');
  assert.equal(git(project, 'status', '--porcelain'), '');

  // Publish a second release to the local Git remote and exercise the real CLI upgrade.
  const source = join(market, 'packages/codex');
  const manifestPath = join(source, '.codex-plugin/plugin.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  manifest.version += '-upgrade-test';
  writeFileSync(manifestPath, JSON.stringify(manifest));
  writeFileSync(join(source, 'agents/ai-factory-verifier.toml'), '\n# Updated verifier\n', { flag: 'a' });
  writeFileSync(join(source, 'skills/delegate/SKILL.md'), '\nUpdated delegate.\n', { flag: 'a' });
  git(market, 'commit', '-qam', 'Second fixture release');
  plugin('marketplace', 'upgrade', 'edezacas');
  const upgraded = plugin('add', 'ai-factory@edezacas');
  assert.equal(upgraded.version, manifest.version);
  const verifier = join(upgraded.installedPath, 'agents/ai-factory-verifier.toml');
  assert.ok(readFileSync(verifier, 'utf8').includes('# Updated verifier'));
  const updated = (await listSkills(project, env)).skills.find(s => s.name === 'ai-factory:delegate');
  assert.ok(readFileSync(updated.path, 'utf8').includes('Updated delegate.'));
  assert.equal(existsSync(join(profile, 'agents/ai-factory-verifier.toml')), false);

  plugin('remove', 'ai-factory@edezacas');
  assert.equal(existsSync(verifier), false);
  assert.equal((await listSkills(project, env)).skills.some(s => s.name.startsWith('ai-factory:')), false);
  plugin('marketplace', 'remove', 'edezacas');
  assert.equal(plugin('marketplace', 'list').marketplaces.some(m => m.name === 'edezacas'), false);
});
