import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkScope } from './check-scope.mjs';
import { gate } from './gate.mjs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd();
const branch = () => git('branch', '--show-current');

export function withIndex(dir, run) {
  const temp = mkdtempSync(join(dir, 'checked-index-'));
  try {
    return run({ ...process.env, GIT_INDEX_FILE: join(temp, 'index') });
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

export function checkedCommit({ head, task, message, harness, beforeCommit, dir = tmpdir() }) {
  const ref = branch();
  const scope = readFileSync(task, 'utf8');
  const index = git('write-tree');
  function snapshot(env) {
    execFileSync('git', ['read-tree', head], { env });
    execFileSync('git', ['add', '-A', '--', '.'], { env });
    return execFileSync('git', ['write-tree'], { env, encoding: 'utf8' }).trim();
  }
  function guard(env, tree) {
    if (git('write-tree') !== index) throw Error('Index changed during the checks');
    if (git('rev-parse', 'HEAD') !== head || branch() !== ref || readFileSync(task, 'utf8') !== scope
      || (tree && snapshot(env) !== tree)) throw Error('HEAD, task or files changed during the checks');
  }

  return withIndex(dir, env => {
    guard(env);
    const tree = snapshot(env);
    const paths = (a, b) => git('diff', '--name-only', '-z', '--no-renames', a, b).split('\0').filter(Boolean);
    const staged = new Set(paths(head, index));
    if (paths(index, tree).some(path => staged.has(path))) throw Error('Reconcile staged changes before closing');
    checkScope(scope, head, tree);
    gate(harness, process.cwd());
    guard(env, tree);
    // Persist the intended parent and tree before advancing the ref, for crash recovery.
    beforeCommit(tree, index, ref);
    guard(env, tree);
    if (!paths(head, tree).length) return head;
    // A project hook could reject the commit or change the tree that passed the checks.
    execFileSync('git', ['-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', message], { env, stdio: ['ignore', 2, 2] });
    const commit = git('rev-parse', 'HEAD');
    if (git('show', '-s', '--format=%P %T', commit) !== `${head} ${tree}` || branch() !== ref)
      throw Error('Commit differs from the checked tree or parent. Inspect HEAD before continuing.');
    // Two-tree merge refuses to overwrite a conflicting local index entry.
    if (git('write-tree') !== index) throw Error('Index changed during commit');
    git('read-tree', '-i', '-m', head, commit);
    return commit;
  });
}
