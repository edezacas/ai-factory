import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trimEnd();
const text = s => typeof s === 'string' && s.trim();

function coverage(spec, checks) {
  const criteria = new Set(spec.split('\n').map(line => line.trim()).filter(Boolean));
  if (!Array.isArray(checks) || checks.length !== criteria.size) return false;
  return checks.every(check => criteria.delete(check?.criterion) && text(check.command)
    && text(check.expected) && text(check.observed) && check.verdict === 'pass');
}

export function review({ action, job, input, setup, gate, clean, save }) {
  const { head, revision, request, spec, decisions, base } = job;
  // Job IDs contain no dots, so no other job can own this path.
  const copy = job.path + '.review';

  function discard() {
    if (!existsSync(copy)) return;
    if (git(copy, 'rev-parse', '--show-toplevel') !== copy || git(copy, 'branch', '--show-current'))
      throw Error('Review path in use: ' + copy);
    // The copy is disposable, so its installed dependencies and leftovers go with it.
    git(job.path, 'worktree', 'remove', '--force', copy);
  }

  function pristine() {
    if (!existsSync(copy)) throw Error('Review copy missing, run review again');
    if (git(copy, 'rev-parse', 'HEAD') !== head || git(copy, 'status', '--porcelain'))
      throw Error('Review copy changed, run review again: ' + copy);
  }

  function record(verdict, evidence, checks) {
    job.review = { head, revision, action, verdict, evidence, checks };
    (job.reviews ??= []).push(job.review);
    if (verdict === 'fail') {
      job.failures.push({ head, revision, action, evidence });
      job.status = --job.remaining === 0 ? 'exhausted' : 'active';
    } else {
      job.status = verdict === 'pass' ? 'verified' : 'unverified';
    }
    save();
  }

  if (action === 'review') {
    if (!job.tasks.length || job.tasks.some(t => t.state !== 'integrated')) throw Error('Integrate all tasks first');
    // A failed gate can be transient. A verifier's finding needs a correction before asking again.
    if (job.review?.verdict === 'fail' && job.review.action === 'verdict')
      throw Error('Correct the failed candidate before another review');
    if (job.status === 'verified') throw Error('Already verified');
    clean();
    discard();
    // Only a checkout of the commit shows a file that the job worktree has and the commit lacks.
    git(job.path, 'worktree', 'add', '-q', '-f', '--detach', copy, head);
    setup(copy);
    pristine();
    try {
      gate(copy);
      pristine();
      clean();
    } catch (error) {
      if (error.defect) record('fail', error.message);
      throw Error(error.message + ' in ' + copy);
    }
    job.status = 'reviewing';
    job.review = { head, revision };
    save();
    // Only the independent inputs go to the verifier, even on a second review.
    return { head, revision, request, spec, decisions, path: copy, base, setup: job.setup };
  }

  if (job.status !== 'reviewing') throw Error('No pending review');
  if (job.review.head !== head || job.review.revision !== revision || input.head !== head || input.revision !== revision) {
    throw Error('Stale verdict for a different candidate or spec');
  }
  const { verdict, evidence, checks } = input;
  if (!['pass', 'fail', 'cannot verify'].includes(verdict)) throw Error('Invalid verdict');
  if (!text(evidence)) throw Error('Missing evidence');
  if (verdict === 'pass' && !coverage(spec, checks)) throw Error('Expected matching evidence for each criterion');
  clean();
  pristine();
  record(verdict, evidence, checks);
  discard();
  return job;
}
