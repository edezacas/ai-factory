import { execFileSync } from 'node:child_process';
import { lstatSync } from 'node:fs';
import { readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { replay } from './replay.mjs';

// Only read regular files under the fixture. A missing plan after cleanup is expected.
async function plans(cwd, path = 'docs') {
  const files = {};
  if (!lstatSync(join(cwd, path), { throwIfNoEntry: false })?.isDirectory()) return files;
  if (path === 'docs') return plans(cwd, 'docs/plans');
  for (const entry of await readdir(join(cwd, path), { withFileTypes: true })) {
    const rel = join(path, entry.name);
    if (entry.isDirectory()) Object.assign(files, await plans(cwd, rel));
    else if (entry.isFile() && rel.endsWith('.md')) files[rel] = await readFile(join(cwd, rel), 'utf8');
  }
  return files;
}

async function log(cwd) {
  const dir = join(cwd, '.harness');
  const file = join(dir, 'log.jsonl');
  if (!lstatSync(dir, { throwIfNoEntry: false })?.isDirectory() ||
      !lstatSync(file, { throwIfNoEntry: false })?.isFile()) return '';
  return readFile(file, 'utf8');
}

export async function recordRun(cwd, dir, checks = []) {
  const options = { cwd, maxBuffer: 64 * 1024 * 1024 };
  const git = (...args) => execFileSync('git', args, { ...options, encoding: 'utf8' });
  let previousLog = '';
  const seen = new Set();
  const evidence = { checks, turns: [], complete: false };
  async function save(file, value) {
    const target = join(dir, file);
    await writeFile(target + '.tmp', Buffer.isBuffer(value) ? value : JSON.stringify(value, null, 2) + '\n');
    await rename(target + '.tmp', target);
  }

  async function snapshot() {
    const head = git('rev-parse', 'HEAD').trim();
    const branch = git('branch', '--show-current').trim() || null;
    const branches = Object.fromEntries(git('for-each-ref', '--format=%(refname:strip=2) %(objectname)', 'refs/heads')
      .trim().split('\n').filter(Boolean).map(line => line.split(' ')));
    // Branch tips alone cannot distinguish a job checkout from a branch created in place.
    const worktrees = git('worktree', 'list', '--porcelain', '-z').split('\0\0').filter(Boolean).map(entry => {
      const [location, ...fields] = entry.split('\0');
      const field = prefix => fields.find(value => value.startsWith(prefix))?.slice(prefix.length) ?? null;
      return { path: location.slice('worktree '.length), head: field('HEAD '), branch: field('branch refs/heads/') };
    });
    const dirty = git('status', '--porcelain=v1', '-z', '-uall', '--no-renames').split('\0').filter(Boolean);
    // Include commits subsequently amended or reset, even inside a single turn.
    const history = git('rev-list', 'HEAD').trim().split('\n');
    const commits = [];
    for (const id of git('rev-list', '--all', '--reflog', '--reverse', '--topo-order', 'HEAD').trim().split('\n')) {
      if (seen.has(id)) continue;
      seen.add(id);
      const paths = git('diff-tree', '--root', '--no-commit-id', '-r', '-m', '--no-renames', '--name-only', '-z', id)
        .split('\0').filter(Boolean);
      commits.push({ id, paths });
    }
    if (commits.length) {
      // Self-contained, including the fixture and any now-unreachable stages.
      await save('history.pack', execFileSync('git', ['pack-objects', '--stdout', '--revs'],
        { ...options, input: [...seen].join('\n') + '\n' }));
    }
    const current = await log(cwd);
    const logReset = !current.startsWith(previousLog);
    const records = current.slice(logReset ? 0 : previousLog.length).split('\n').filter(Boolean).map(line => {
      try { return JSON.parse(line); } catch { return { invalid: line }; }
    });
    previousLog = current;
    const diff = dirty.length ? git('diff', '--no-ext-diff', '--no-textconv', '--binary', 'HEAD') : '';
    return { branch, branches, worktrees, head, dirty, diff, commits, history, plans: await plans(cwd), records, logReset };
  }

  evidence.initial = await snapshot();
  await save('evidence.json', evidence);
  return {
    async observe(turn) {
      evidence.turns.push({ ...turn, ...await snapshot() });
      await save('evidence.json', evidence);
      return evidence.turns;
    },
    async finish(routing) {
      evidence.routing = routing;
      evidence.complete = true;
      await save('evidence.json', evidence);
      await save('process.json', replay(evidence));
    },
  };
}
