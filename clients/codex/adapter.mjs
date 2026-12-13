import { readFileSync } from 'node:fs';

const agents = JSON.parse(readFileSync(new URL('./agents.json', import.meta.url), 'utf8'));
export const manifestPath = '.codex-plugin/plugin.json';

// The child reads its role file after Codex has already chosen the model.
export function renderDispatch(template) {
  return template.replace(/{{spawn:(\w+)}}/g, (_, role) => {
    const { model, reasoning_effort } = agents[role];
    const options = {};
    if (model !== 'inherit') options.model = model;
    if (reasoning_effort) options.reasoning_effort = reasoning_effort;
    return Object.keys(options).length ? '`' + JSON.stringify(options) + '`' : 'Omit both fields';
  });
}

export function renderAgent({ name, description, body, skills }) {
  const id = 'ai-factory-' + name;
  const instructions = [body.trimEnd(), ...skills.map(s => '# ' + s.name + '\n\n' + s.body.trimEnd())];
  // TOML basic strings support JSON's quote, backslash and newline escapes.
  const quoted = text => JSON.stringify(text).replace(/\x7f/g, '\\u007f');
  const prompt = instructions.join('\n\n').split('\n')
    .map(line => quoted(line).slice(1, -1)).join('\n');
  const lines = [
    'name = ' + quoted(id),
    'description = ' + quoted(description),
    'developer_instructions = """', prompt, '"""',
  ];
  return { path: 'agents/' + id + '.toml', text: lines.join('\n') + '\n' };
}
