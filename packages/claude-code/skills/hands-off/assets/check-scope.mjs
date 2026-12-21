import { execFileSync } from 'node:child_process';

// Compare Git trees so a rename checks both paths and every new file is included.
export function checkScope(task, head, tree) {
  const section = task.split(/^## /m).find(s => s.startsWith('Files\n')) ?? '';
  const allowed = new Set([...section.matchAll(/^- `([^`\n]+)`$/gm)].map(match => match[1]));
  const paths = execFileSync('git', ['diff', '--name-only', '-z', '--no-renames', head, tree], { encoding: 'utf8' });
  const outside = paths.split('\0').filter(path => path && !allowed.has(path));
  if (outside.length) throw Error('Outside task scope: ' + outside.join(', '));
}
