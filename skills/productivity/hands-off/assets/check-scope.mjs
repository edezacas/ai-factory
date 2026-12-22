import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { defect } from './gate.mjs';

// Compare Git trees so a rename checks both paths and every new file is included.
export function checkScope(task, head, tree) {
  const section = task.split(/^## /m).find(s => s.startsWith('Files\n')) ?? '';
  const allowed = new Set([...section.matchAll(/^- `([^`\n]+)`$/gm)].map(match => match[1]));
  const paths = (...args) => execFileSync('git', args, { encoding: 'utf8' }).split('\0').filter(Boolean);
  const outside = paths('diff', '--name-only', '-z', '--no-renames', head, tree).filter(path => !allowed.has(path));
  if (outside.length) throw defect('Outside task scope: ' + outside.join(', '));
  // Git silently leaves ignored files out of the tree, so the checks would pass on a file the commit lacks.
  const present = [...allowed].filter(path => existsSync(path));
  const committed = new Set(present.length ? paths('ls-tree', '-z', '--name-only', tree, '--', ...present) : []);
  const missing = present.filter(path => !committed.has(path));
  if (missing.length) throw defect('Listed files that Git would leave out of the commit, check its ignore rules: ' + missing.join(', '));
}
