// Register the packaged skills and the two native agents in the current Codex profile.
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { closeSync, existsSync, linkSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const profile = resolve(process.env.CODEX_HOME || join(homedir(), '.codex'));
const agents = join(profile, 'agents');
const archive = join(root, 'packages', 'codex');
const pluginId = 'ai-factory@edezacas';
const marker = '# Installed by ai-factory. SHA-256 ';
const hash = text => createHash('sha256').update(text).digest('hex');
const read = path => readFileSync(path, 'utf8');

function cli(...args) {
  return JSON.parse(execFileSync(process.env.CODEX_BIN || 'codex', ['plugin', ...args, '--json'], {
    env: { ...process.env, CODEX_HOME: profile }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'],
  }));
}

// Only a regular file with its original payload is ours to update or remove.
function ownership(path) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat) return 'absent';
  if (!stat.isFile()) return 'foreign';
  const text = read(path);
  const end = text.indexOf('\n');
  return text.slice(0, end) === marker + hash(text.slice(end + 1)) ? 'owned' : 'foreign';
}

function install() {
  const names = readdirSync(join(archive, 'agents')).filter(name => /^ai-factory-[\w-]+\.toml$/.test(name));
  if (!names.length) throw new Error('The Codex package contains no agent definitions');
  for (const name of names) {
    if (ownership(join(agents, name)) === 'foreign') throw new Error('Preserve or move the existing agent first: ' + join(agents, name));
  }
  const catalog = cli('marketplace', 'list').marketplaces.find(m => m.name === 'edezacas');
  if (!catalog) cli('marketplace', 'add', root);
  else if (catalog.marketplaceSource?.sourceType === 'git') cli('marketplace', 'upgrade', 'edezacas');
  else if (realpathSync(catalog.root) !== realpathSync(root)) {
    throw new Error('The edezacas marketplace already points to ' + catalog.root + '. Run the installer from that checkout.');
  }
  // Check the release before changing the enabled plugin.
  const source = catalog?.marketplaceSource?.sourceType === 'git'
    ? cli('marketplace', 'list').marketplaces.find(m => m.name === 'edezacas').root : root;
  const manifest = '.codex-plugin/plugin.json';
  const expected = JSON.parse(read(join(archive, manifest))).version;
  const published = join(source, 'packages', 'codex');
  if (JSON.parse(read(join(published, manifest))).version !== expected ||
      names.some(name => read(join(published, 'agents', name)) !== read(join(archive, 'agents', name)))) {
    throw new Error('The marketplace and this installer checkout contain different releases. Use matching refs.');
  }
  const installed = cli('add', pluginId);
  if (installed.version !== expected) throw new Error('Codex installed an unexpected version: ' + installed.version);
  for (const name of names) {
    const body = read(join(installed.installedPath, 'agents', name));
    if (body !== read(join(archive, 'agents', name))) throw new Error('Unexpected packaged role: ' + name);
    const target = join(agents, name);
    const state = ownership(target);
    if (state === 'foreign') throw new Error('Agent changed during installation: ' + target);
    const content = marker + hash(body) + '\n' + body;
    if (state === 'owned' && read(target) === content) continue;
    const tmp = join(agents, '.' + randomUUID());
    writeFileSync(tmp, content, { flag: 'wx' });
    try {
      if (state === 'absent') linkSync(tmp, target);
      else renameSync(tmp, target);
    } finally {
      if (existsSync(tmp)) unlinkSync(tmp);
    }
  }
  removeOwnedExcept(names);
  console.log('Installed ' + pluginId + ' ' + expected + '. Start a new Codex session.');
}

function removeOwnedExcept(keep) {
  for (const name of readdirSync(agents)) {
    if (!name.startsWith('ai-factory-') || !name.endsWith('.toml') || keep.includes(name)) continue;
    const target = join(agents, name);
    if (ownership(target) === 'owned') unlinkSync(target);
    else console.log('Preserved existing agent: ' + target);
  }
}

function uninstall() {
  if (cli('list', '--marketplace', 'edezacas').installed.some(p => p.pluginId === pluginId)) cli('remove', pluginId);
  removeOwnedExcept([]);
  console.log('Uninstalled ai-factory from this Codex profile.');
}

const command = process.argv[2];
if (!['install', 'uninstall'].includes(command) || process.argv.length !== 3) {
  console.error('Usage: node scripts/codex.mjs install|uninstall');
  process.exitCode = 2;
} else {
  mkdirSync(agents, { recursive: true });
  const lock = join(profile, '.ai-factory-install.lock');
  // Serialize package registration and role replacement across installer processes.
  let fd;
  try {
    fd = openSync(lock, 'wx');
    writeFileSync(fd, String(process.pid));
    if (command === 'install') install();
    else uninstall();
  } catch (error) {
    console.error(fd === undefined && error.code === 'EEXIST'
      ? 'Install lock exists at ' + lock + '. If its process has exited, remove the lock and retry.'
      : error.message);
    process.exitCode = 1;
  } finally {
    if (fd !== undefined) {
      closeSync(fd);
      unlinkSync(lock);
    }
  }
}
