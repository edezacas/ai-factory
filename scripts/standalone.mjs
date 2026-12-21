import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [client, name, dest] = process.argv.slice(2);
if (!['codex', 'claude-code'].includes(client) || !['delegate', 'hands-off'].includes(name) || !dest || process.argv.length !== 5)
  throw Error('Usage: node scripts/standalone.mjs <codex|claude-code> <delegate|hands-off> <new directory>');

const skills = join(import.meta.dirname, '../packages', client, 'skills');
const roles = join(import.meta.dirname, '../roles');
const read = path => readFileSync(path, 'utf8');
const body = skill => read(join(skills, skill, 'SKILL.md')).replace(/^---\n[^]*?\n---\n/, '').trim();
const reference = (file, text) => writeFileSync(join(dest, 'references', file + '.md'), text + '\n');

function bundleRoles() {
  for (const skill of ['ask-me', 'write-why']) reference(skill, body(skill));
  const catalog = JSON.parse(read(join(roles, 'catalog.json')));
  for (const role of ['implementer', 'verifier']) {
    const instructions = read(join(roles, role + '.md')).trim();
    const guidance = catalog[role].skills.map(skill => '# ' + skill + '\n\n' + body(skill));
    reference(role, [instructions, ...guidance].join('\n\n'));
  }
  reference('dispatch', `# Standalone dispatch

Use the directory containing [SKILL.md](../SKILL.md) for scripts and templates. When the main instructions call for ask-me or write-why, follow [ask-me](ask-me.md) or [write-why](write-why.md) here.

${client === 'codex' ? 'Use spawn_agent with the default agent and fork_turns "none".' : 'Use a fresh general-purpose subagent with no conversation history.'} Give each agent the absolute path of its role file and ask it to read and follow the entire file before starting. Stop if the agent or instructions are unavailable.

- Give the [implementer](implementer.md) only the task file path. Retain the agent identifier until the stage closes. Resume it with failed checks or corrections. In a new session, use a fresh implementer with the updated task.
- Only at the user's request, give a fresh [verifier](verifier.md) the plan path and starting Git commit. It reviews without changing files.`);
}

mkdirSync(dest);
try {
  cpSync(join(skills, name), dest, { recursive: true });
  if (name === 'delegate') bundleRoles();
} catch (error) {
  rmSync(dest, { recursive: true, force: true });
  throw error;
}
