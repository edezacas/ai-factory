import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { withIndex } from './checked.mjs';

// A rename can replace an empty lock directory but never a competing owner's
// nonempty directory. Reap only the specific PID we found dead.
export function lock(dir) {
  const target = join(dir, 'lock');
  const owner = existsSync(target) && readdirSync(target)[0];
  if (owner) {
    if (!/^[1-9]\d*$/.test(owner)) throw Error('Invalid job lock');
    try {
      process.kill(Number(owner), 0);
      throw Error('Job locked by process ' + owner);
    } catch (error) {
      if (error.code !== 'ESRCH') throw error;
      rmdirSync(join(target, owner));
    }
  }
  const claim = mkdtempSync(join(dir, '.claim-'));
  const pid = String(process.pid);
  mkdirSync(join(claim, pid));
  try {
    renameSync(claim, target);
  } catch (error) {
    rmdirSync(join(claim, pid));
    rmdirSync(claim);
    throw error;
  }
  return () => rmdirSync(join(target, pid));
}

export function recover(task, intent) {
  const git = (...args) => execFileSync('git', args, { cwd: task.path, encoding: 'utf8' }).trimEnd();
  if (task.state !== 'running' || !existsSync(intent)) throw Error('Unexpected task HEAD');
  const { base, tree, index, branch } = JSON.parse(readFileSync(intent, 'utf8'));
  const current = git('rev-parse', 'HEAD');
  if (task.base !== base || task.branch !== branch || git('show', '-s', '--format=%P %T', current) !== base + ' ' + tree)
    throw Error('Unexpected task HEAD');

  // A crash after commit may have left the real index at its pre-commit tree.
  const actual = git('write-tree');
  if (actual !== tree) {
    if (actual !== index) throw Error('Reconcile unexpected index changes in ' + task.path);
    withIndex(dirname(intent), env => {
      const options = { cwd: task.path, env };
      execFileSync('git', ['read-tree', current], options);
      if (execFileSync('git', ['status', '--porcelain', '-uall'], options).length)
        throw Error('Reconcile unexpected working files in ' + task.path);
    });
    git('read-tree', '-i', '-m', base, current);
  }
  return current;
}
