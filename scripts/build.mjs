import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const dirs = path => readdirSync(path, { withFileTypes: true })
  .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
const version = json(join(root, 'package.json')).version;
const skills = new Map();
for (const category of dirs(join(root, 'skills'))) {
  const parent = join(root, 'skills', category);
  for (const name of dirs(parent)) {
    const dir = join(parent, name);
    if (!existsSync(join(dir, 'SKILL.md'))) continue;
    if (skills.has(name)) throw new Error('Duplicate skill: ' + name);
    skills.set(name, dir);
  }
}

function skillBody(name) {
  const dir = skills.get(name);
  if (!dir) throw new Error('Unknown required skill: ' + name);
  const text = readFileSync(join(dir, 'SKILL.md'), 'utf8');
  const end = text.indexOf('\n---\n', 4);
  if (!text.startsWith('---\n') || end < 0) throw new Error('Missing skill header: ' + name);
  return { name, body: text.slice(end + 5).trimStart() };
}

// Rules for the autonomous roles, apart from the catalog of the supervised ones. The titles
// avoid the skill names, which would invite a worker to open those skills.
const handsOffRoles = {
  implementer: { 'Testing rules': 'tdd', 'Design rules': 'code-design' },
  verifier: { 'Review criteria': 'review-change' },
};

// The coordinator owns dispatch and consumes JSON. Only the review criteria are shared.
function reviewCriteria(body) {
  const lines = body.split('\n');
  const sections = [];
  let fenced = false;
  lines.forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    else if (!fenced && line.startsWith('## ')) sections.push([line.slice(3).trim(), i]);
  });
  const expected = ['Who reviews', 'What to review against', 'Evidence', 'Past the diff', 'Verdict', 'Report'];
  const found = sections.map(([title]) => title);
  if (found.join() !== expected.join()) {
    throw new Error('Decide which review-change sections hands-off shares. Expected ' + expected.join(', ') + '. Found ' + found.join(', '));
  }
  const start = Object.fromEntries(sections);
  return lines.slice(start.Evidence, start.Report).join('\n');
}

function handsOffGuidance([title, name]) {
  const { body } = skillBody(name);
  return '# ' + title + '\n\n' + (name === 'review-change' ? reviewCriteria(body) : body).trimEnd();
}

function files(dir, prefix = '') {
  return readdirSync(join(dir, prefix), { withFileTypes: true }).flatMap(entry => {
    const path = join(prefix, entry.name);
    return entry.isDirectory() ? files(dir, path) : [path];
  }).sort();
}

async function build(client, check) {
  const source = join(root, 'clients', client);
  const adapter = await import(pathToFileURL(join(source, 'adapter.mjs')));
  const packages = join(root, 'packages');
  if (!check) mkdirSync(packages, { recursive: true });
  const stage = mkdtempSync(join(check ? tmpdir() : packages, '.ai-factory-build-'));
  const output = join(stage, 'package');
  function write(path, text) {
    mkdirSync(dirname(join(output, path)), { recursive: true });
    writeFileSync(join(output, path), text);
  }
  try {
    for (const [name, dir] of skills) {
      const dest = join(output, 'skills', name);
      cpSync(dir, dest, { recursive: true, filter: path => relative(dir, path).split(sep)[0] !== 'evals' });
      if (adapter.renderSkill) {
        const path = join(dest, 'SKILL.md');
        writeFileSync(path, adapter.renderSkill(name, readFileSync(path, 'utf8')));
      }
    }
    const overlay = join(source, 'skills');
    if (existsSync(overlay)) cpSync(overlay, join(output, 'skills'), { recursive: true });
    const models = readFileSync(join(source, 'ai-factory-models.md'), 'utf8');
    for (const [workflow, dispatch] of [['delegate', join(source, 'dispatch.md')],
      ['hands-off', join(overlay, 'hands-off/references/dispatch.md')]])
      write('skills/' + workflow + '/references/dispatch.md', readFileSync(dispatch, 'utf8') + '\n' + models);
    write('skills/models/references/models.md', models);
    for (const [name, meta] of Object.entries(json(join(root, 'roles/catalog.json')))) {
      const body = readFileSync(join(root, 'roles', name + '.md'), 'utf8');
      const required = meta.skills.map(skillBody);
      const [, model, effort] = models.match(new RegExp('^- ' + name + ': (\\S+)(?: (\\S+))?$', 'm')) ?? [];
      if (!model) throw new Error('No model for ' + name + ' in the ai-factory-models.md of ' + client);
      const agent = adapter.renderAgent({ name, description: meta.description, body, skills: required, model, effort });
      write(agent.path, agent.text);
    }
    for (const [name, rules] of Object.entries(handsOffRoles)) {
      const path = 'skills/hands-off/references/' + name + '.md';
      const instructions = readFileSync(join(output, path), 'utf8');
      write(path, [...Object.entries(rules).map(handsOffGuidance), instructions].join('\n\n'));
    }
    const manifest = { ...json(join(source, 'plugin.json')), version, skills: './skills/' };
    write(adapter.manifestPath, JSON.stringify(manifest, null, 2) + '\n');
    const target = join(packages, client);
    if (check) {
      const expected = files(output);
      if (!existsSync(target) || JSON.stringify(files(target)) !== JSON.stringify(expected) ||
          expected.some(path => !readFileSync(join(target, path)).equals(readFileSync(join(output, path))))) {
        throw new Error('Rebuild stale package with node scripts/build.mjs ' + client);
      }
      return;
    }
    if (existsSync(target)) renameSync(target, join(stage, 'previous'));
    try {
      renameSync(output, target);
    } catch (error) {
      if (existsSync(join(stage, 'previous'))) renameSync(join(stage, 'previous'), target);
      throw error;
    }
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

const available = dirs(join(root, 'clients'));
const check = process.argv.includes('--check');
const targets = process.argv.slice(2).filter(arg => arg !== '--check');
for (const client of targets.length ? targets : available) {
  if (!available.includes(client)) throw new Error('Unknown client: ' + client);
  await build(client, check);
}
