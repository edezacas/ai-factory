export const manifestPath = '.codex-plugin/plugin.json';

export function renderAgent({ name, description, body, skills, version }) {
  const id = 'ai-factory-' + name;
  const instructions = [body.trimEnd(), ...skills.map(s => '# ' + s.name + '\n\n' + s.body.trimEnd())];
  // TOML basic strings support JSON's quote, backslash and newline escapes.
  const quoted = text => JSON.stringify(text).replace(/\x7f/g, '\\u007f');
  const prompt = instructions.join('\n\n').split('\n')
    .map(line => quoted(line).slice(1, -1)).join('\n');
  const lines = [
    'name = ' + quoted(id),
    'description = ' + quoted(description + ' (ai-factory ' + version + ')'),
    'developer_instructions = """', prompt, '"""',
  ];
  return { path: 'agents/' + id + '.toml', text: lines.join('\n') + '\n' };
}
