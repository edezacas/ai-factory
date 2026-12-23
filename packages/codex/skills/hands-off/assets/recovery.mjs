import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmdirSync, rmSync } from 'node:fs';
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
      throw Error(`Job locked by process ${owner}. If that is not a job command, remove ${target}`);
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
  // Abandoning a job removes the lock with it.
  return () => rmSync(join(target, pid), { recursive: true, force: true });
}

// Returns whether HEAD is the commit that an interrupted close had prepared.
export function recover(job, intent) {
  const git = (...args) => execFileSync('git', args, { cwd: job.path, encoding: 'utf8' }).trimEnd();
  if (!existsSync(intent)) return false;
  const { tree } = JSON.parse(readFileSync(intent, 'utf8'));
  const current = git('rev-parse', 'HEAD');
  if (git('show', '-s', '--format=%P %T', current) !== job.head + ' ' + tree) return false;

  // A crash after commit may have left the real index at its pre-commit tree.
  if (git('write-tree') !== tree) {
    withIndex(dirname(intent), env => {
      const options = { cwd: job.path, env };
      execFileSync('git', ['read-tree', current], options);
      if (execFileSync('git', ['status', '--porcelain', '-uall'], options).length)
        throw Error('Reconcile unexpected working files in ' + job.path);
    });
    // Git refuses to replace an entry staged since then.
    git('read-tree', '-i', '-m', job.head, current);
  }
  return true;
}
