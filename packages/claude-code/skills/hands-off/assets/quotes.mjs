import { spawnSync } from 'node:child_process';

const flat = s => s.replace(/\s+/g, ' ').trim();

// Whether a text holds these exact words, whatever its line breaks.
export const quotes = (content, words) => typeof words === 'string' && flat(words) !== '' && flat(content).includes(flat(words));

// A file as a commit holds it, or null when the commit lacks it.
export function committed(cwd, commit, path) {
  const file = spawnSync('git', ['cat-file', 'blob', commit + ':' + path], { cwd, encoding: 'utf8' });
  return file.status === 0 ? file.stdout : null;
}
