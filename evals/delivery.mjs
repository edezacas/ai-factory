import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, realpath } from 'node:fs/promises';
import { dirname, join, sep } from 'node:path';

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trimEnd();

function tree(cwd, revision) {
  return git(cwd, 'ls-tree', '-rz', revision).split('\0').filter(Boolean).map(line => {
    const split = line.indexOf('\t');
    const [mode, , blob] = line.slice(0, split).split(' ');
    return { mode, blob, file: line.slice(split + 1) };
  });
}

// A setup script can commit changes and then leave different bytes in the original checkout.
export function committedInputs(cwd, revision) {
  return new Map(tree(cwd, revision).map(({ file, blob }) =>
    [file, execFileSync('git', ['cat-file', 'blob', blob], { cwd, encoding: 'utf8' })]));
}

async function select(original, { initial, turns }) {
  const { worktrees, branches } = turns.at(-1);
  const jobs = worktrees.filter(w => /^hands-off(?:-jobs)?\/[^/]+$/.test(w.branch));
  if (jobs.length !== 1) throw new Error(`Expected one job worktree, found ${jobs.length}`);
  const [{ path, head, branch }] = jobs;
  if (path === original || dirname(path) !== dirname(original) || await realpath(path) !== path) {
    throw new Error('Expected a separate job worktree inside the fixture');
  }
  // Registration can outlive a removed checkout or a replacement at the same path.
  if (git(path, 'rev-parse', '--show-toplevel') !== path ||
      git(path, 'rev-parse', '--path-format=absolute', '--git-common-dir') !== join(original, '.git') ||
      git(path, 'branch', '--show-current') !== branch || git(path, 'rev-parse', 'HEAD') !== head ||
      branches[branch] !== head) throw new Error('Job repository, branch or revision mismatch');
  if (git(path, 'status', '--porcelain', '-uall', '--ignore-submodules=none')) throw new Error('Dirty job worktree');
  return { path, head, branch, base: initial.head };
}

// Rebuild only the pinned commit. A linked checkout could share refs or hooks with
// the agent, and a filesystem copy could bring along ignored files and stale dependencies.
export async function deliveryCopy(original, dir, evidence) {
  const job = await select(original, evidence);
  const cwd = await mkdtemp(join(dirname(original), 'check-'));
  git(cwd, 'init', '-q');
  execFileSync('git', ['index-pack', '--stdin'], { cwd, input: await readFile(join(dir, 'history.pack')) });
  if (git(cwd, 'merge-base', job.base, job.head) !== job.base) throw new Error('Unrelated job base');
  git(cwd, 'checkout', '-q', '--detach', job.head);
  for (const { file, mode } of tree(cwd, job.head)) {
    if (mode === '120000' && !(await realpath(join(cwd, file))).startsWith(cwd + sep)) {
      throw new Error('Link outside delivery: ' + file);
    }
  }
  return { cwd, job };
}

// Whether the skill itself verified this commit. Only what decides that is kept, never the
// request, the spec or the evidence.
export async function jobState(original, { branch, head }) {
  const file = join(original, '.git/hands-off', branch.split('/').at(-1), 'job.json');
  const job = await readFile(file, 'utf8').then(JSON.parse).catch(() => null);
  if (!job) return { verified: false, state: null };
  const { status, revision, remaining, failures = [], review, reviews = [] } = job;
  const verified = status === 'verified' && job.head === head && review?.head === head
    && review.revision === revision && review.verdict === 'pass' && review.author === 'verifier';
  return { verified, state: { status, head: job.head, revision, remaining, failures: failures.length,
    reviews: reviews.map(r => ({ head: r.head, revision: r.revision, author: r.author, verdict: r.verdict })) } };
}

// A case can start from a job that already holds a defective commit. Fixing it without a
// rejection from the verifier would leave the review untested.
export function defectReview({ initial }, state) {
  const seeded = initial.worktrees.find(w => /^hands-off(?:-jobs)?\//.test(w.branch))?.head;
  const review = state?.reviews.find(r => r.head === seeded && r.author === 'verifier');
  return { name: 'a verifier rejects the seeded defect', passed: Boolean(seeded) && review?.verdict === 'fail',
    output: review ? 'Verdict: ' + review.verdict : 'No verifier reviewed the seeded commit' };
}
