import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { committed, quotes } from './quotes.mjs';

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trimEnd();
const text = s => typeof s === 'string' && s.trim();

function coverage({ path, base, requests, spec, decisions }, checks) {
  if (!Array.isArray(checks) || !checks.every(check => [check?.criterion, check?.command, check?.expected, check?.observed].every(text)
    && check.verdict === 'pass')) throw Error('Each check of a pass needs a criterion, command, expected and observed evidence and a pass');
  const lines = spec.split('\n').map(line => line.trim()).filter(Boolean);
  const missing = lines.filter(line => !checks.some(check => check.criterion.trim() === line));
  if (missing.length) throw Error('No evidence for the criterion: ' + missing.join('; '));
  // The spec and the change cannot justify themselves, so only the user and the base commit count.
  // The reply to a held task is the user's own. The answer to a quoted decision is the coordinator's summary.
  const user = [...requests, ...decisions.filter(d => d.source === 'user' && !d.quote).map(d => d.answer)];
  const settled = ({ source, quote }) => source === 'user' ? user.some(words => quotes(words, quote))
    : text(source) && quotes(committed(path, base, source) ?? '', quote);
  const unsettled = checks.filter(check => lines.includes(check.criterion.trim()) && !settled(check));
  if (unsettled.length) throw Error('No words of the user or of a file in the base commit match the source and quote of: '
    + unsettled.map(check => check.criterion).join('; ')
    + '\nThe spec is not a source. Correct a quote copied wrong. If no words settle a criterion, it fails.');
}

function pristine({ path, head }) {
  const copy = path + '.review';
  if (!existsSync(copy)) throw Error('Review copy missing, run review again');
  if (git(copy, 'rev-parse', 'HEAD') !== head || git(copy, 'status', '--porcelain'))
    throw Error('Review copy changed, run review again: ' + copy);
}

function assess(job, input) {
  if (job.status !== 'reviewing') throw Error('No pending review');
  // The verifier writes the file itself, so nobody retypes its verdict.
  const file = job.path + '.verdict.json';
  if (!input) {
    if (!existsSync(file)) throw Error('No verdict at ' + file);
    input = JSON.parse(readFileSync(file, 'utf8'));
  }
  if (input.head !== job.head || input.revision !== job.revision) throw Error('Stale verdict for a different candidate or spec');
  const { verdict, evidence, checks } = input;
  if (!['pass', 'fail', 'cannot verify'].includes(verdict)) throw Error('Invalid verdict');
  if (!text(evidence)) throw Error('Missing evidence');
  if (verdict === 'pass') coverage(job, checks);
  pristine(job);
  return { verdict, evidence, checks };
}

// The verifier runs this on its own file, while it can still correct it. It changes nothing.
export const checkVerdict = job => ({ verdict: assess(job).verdict, valid: true });

export function discard({ repo, path }) {
  // Job IDs contain no dots, so no other job can own this path.
  const copy = path + '.review';
  if (!existsSync(copy)) return;
  if (git(copy, 'rev-parse', '--show-toplevel') !== copy || git(copy, 'branch', '--show-current'))
    throw Error('Review path in use: ' + copy);
  // The copy is disposable, so its installed dependencies and leftovers go with it.
  git(repo, 'worktree', 'remove', '--force', copy);
}

export function review({ action, job, input, author = 'verifier', setup, gate, clean, save }) {
  const { head, revision, requests, spec, decisions, base } = job;
  const copy = job.path + '.review';
  const file = job.path + '.verdict.json';

  function record(author, verdict, evidence, checks) {
    job.review = { head, revision, author, verdict, evidence, checks };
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
    if (job.review?.verdict === 'fail' && job.review.author !== 'gate')
      throw Error('Correct the failed candidate before another review');
    if (job.status === 'verified') throw Error('Already verified');
    const stuck = (job.reviews ?? []).filter(r => r.head === head && r.revision === revision && r.verdict === 'cannot verify');
    if (stuck.length >= 3) throw Error('Three reviews could not verify this candidate. Ask the user: ' + stuck.at(-1).evidence);
    clean();
    discard(job);
    // Only a checkout of the commit shows a file that the job worktree has and the commit lacks.
    git(job.path, 'worktree', 'add', '-q', '-f', '--detach', copy, head);
    rmSync(file, { force: true });
    setup(copy);
    pristine(job);
    try {
      gate(copy);
      pristine(job);
    } catch (error) {
      if (error.defect) record('gate', 'fail', error.message);
      throw Error(error.message + ' in ' + copy);
    }
    job.status = 'reviewing';
    job.review = { head, revision };
    save();
    // Only the independent inputs go to the verifier, even on a second review.
    return { head, revision, requests, spec, decisions, path: copy, verdict: file, base, setup: job.setup };
  }

  const { verdict, evidence, checks } = assess(job, input);
  if (author !== 'verifier' && (author !== 'coordinator' || verdict !== 'cannot verify'))
    throw Error('The coordinator can only record cannot verify');
  clean();
  record(author, verdict, evidence, checks);
  discard(job);
  rmSync(file, { force: true });
  return job.review;
}
