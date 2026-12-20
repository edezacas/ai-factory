#!/usr/bin/env node
// Shows in one call what the main session needs to start or resume a work.
// Usage: node start.mjs   (from the project root; the script itself lives in the delegate skill's assets/)
// Exit code: 0 ready, 1 uncommitted changes or a failing gate, 2 cannot run here.
import { spawnSync, execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { withoutQuestion } from './progress.mjs';

const asset = name => fileURLToPath(new URL(name, import.meta.url));
const git = (...args) =>
  execFileSync('git', ['-c', 'core.quotePath=false', ...args], { encoding: 'utf8', stdio: 'pipe' }).trimEnd();

let commit;
try {
  commit = git('rev-parse', '--short', 'HEAD');
} catch {
  console.error(`start: ${process.cwd()} is not in a git repository with a commit`);
  process.exit(2);
}
console.log(`branch: ${git('branch', '--show-current') || 'none, detached HEAD'} at ${commit}`);

// A work left half done keeps its PROGRESS.md on its own branch, out of sight from here.
const unmerged = git('for-each-ref', '--no-merged', 'HEAD', '--format=%(refname:short)', 'refs/heads/delegate/');
if (unmerged) console.log(`unmerged delegate branches: ${unmerged.split('\n').join(', ')}`);

const plans = 'docs/plans';
const works = (existsSync(plans) ? readdirSync(plans) : [])
  .map(name => `${plans}/${name}/PROGRESS.md`)
  .filter(file => existsSync(file));
for (const file of works) {
  let text = readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
  // An interruption after Git advanced HEAD can leave the old question on disk.
  const at = ref => {
    try { return git('show', `${ref}:./${file}`).replaceAll('\r\n', '\n'); }
    catch { return ''; }
  };
  const committed = at('HEAD');
  if (committed && withoutQuestion(text) !== withoutQuestion(committed)
      && withoutQuestion(text) === withoutQuestion(at('HEAD^'))) {
    console.log(`WARNING: ${file} matches the previous revision. HEAD already committed the progress below. Stop and reconcile the index and working tree before continuing. Do not retry the close.`);
    text = committed;
  }
  console.log(`\nwork in progress: ${file}\n\n${text.trim()}\n`);
}

const hasGate = existsSync('harness.json');
if (!hasGate) {
  console.log(`harness.json: missing. Its form, at the project root:
{ "gate": [
  { "name": "api-tests", "run": "cd api && npm test", "paths": ["api"] },
  { "name": "client-tests", "run": "cd client && npm test", "paths": ["client"] }
] }
Use "paths" only if the project has separate areas. A folder two areas use goes in the steps of both, and a step that checks everything has none.`);
}

const dirty = git('status', '--porcelain');
if (dirty) console.log(`uncommitted changes:\n${dirty}`);

// A resumed work passed the gate when its last stage closed.
const gateFailed = !dirty && !works.length && hasGate
  && spawnSync(process.execPath, [asset('gate.mjs')], { stdio: 'inherit' }).status !== 0;

if (works.length || !dirty) {
  console.log(`\nusage, to run the gate: node "${asset('gate.mjs')}"`);
  // Without arguments stage.mjs only prints its usage.
  console.log(spawnSync(process.execPath, [asset('stage.mjs')], { encoding: 'utf8' }).stderr.trim());
}
if (!works.length && !dirty && !gateFailed) {
  for (const name of ['PLAN.md', 'task.md', 'PROGRESS.md']) {
    console.log(`\n--- template ${name}\n${readFileSync(asset(name), 'utf8').trim()}`);
  }
}
process.exit(dirty || gateFailed ? 1 : 0);
