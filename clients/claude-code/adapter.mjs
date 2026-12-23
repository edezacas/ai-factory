import { readFileSync } from 'node:fs';

const fields = JSON.parse(readFileSync(new URL('./agents.json', import.meta.url), 'utf8'));
export const manifestPath = '.claude-plugin/plugin.json';

export function renderSkill(name, text) {
  const invocation = {
    'hands-off': 'disable-model-invocation: true\nargument-hint: <task or job ID>\n',
    delegate: 'disable-model-invocation: true\nargument-hint: <the task>\n',
    models: 'disable-model-invocation: true\nargument-hint: <what to change>\n',
    tune: 'disable-model-invocation: true\n',
  };
  return text.replace(/^---\n/, '---\n' + (invocation[name] ?? ''));
}

export function renderAgent({ name, description, body, skills, model, effort }) {
  const { tools } = fields[name];
  const header = ['---', 'name: ' + name, 'description: ' + JSON.stringify(description),
    'model: ' + model, ...(effort ? ['effort: ' + effort] : []), 'tools: ' + tools, 'skills:', ...skills.map(s => '  - ' + s.name), '---'];
  return { path: 'agents/' + name + '.md', text: header.join('\n') + '\n\n' + body };
}
