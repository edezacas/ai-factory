#!/usr/bin/env node
// Runs the steps in harness.json in order and stops at the first that fails.
// With --affected, a step that lists "paths" runs only if a file under them changed since HEAD.
// Usage: node gate.mjs [task file] [--affected]   (from the project root; the script itself lives in the delegate skill's assets/)
// The task file only goes on the log line, so each failed round can be tied to its stage.
import { spawnSync, execFileSync } from 'node:child_process';
import { readFileSync, appendFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';

// The log is evidence for this machine, not part of the project: .harness/ ignores itself,
// so it never shows up in git status or in a stage's commit.
const LOG = '.harness/log.jsonl';
const TAIL = 40;
const start = Date.now();
const args = process.argv.slice(2);
const affected = args.includes('--affected');
const task = args.find(a => a !== '--affected') ?? null;
const ran = [];
// The skill version goes on every log line: the scripts are shared by every project that
// uses the installed skill, so the log must say which version ran.
const VERSION = (() => {
  try {
    return readFileSync(new URL('../SKILL.md', import.meta.url), 'utf8').match(/^\s*version:\s*"?([^"\n]+)"?/m)?.[1] ?? null;
  } catch {
    return null;
  }
})();

function finish(result, step, code) {
  mkdirSync('.harness', { recursive: true });
  if (!existsSync('.harness/.gitignore')) writeFileSync('.harness/.gitignore', '*\n');
  appendFileSync(LOG, JSON.stringify({
    ts: new Date().toISOString(), script: 'gate', version: VERSION, result, task, step, steps: ran, durationMs: Date.now() - start,
    close: process.env.DELEGATE_CLOSE ?? null,
  }) + '\n');
  process.exit(code);
}

let steps;
try {
  steps = JSON.parse(readFileSync('harness.json', 'utf8')).gate;
  if (!Array.isArray(steps)) throw new Error('"gate" must be a list of {name, run}');
  for (const { name, paths } of steps) {
    if (paths !== undefined && !(Array.isArray(paths) && paths.every(p => typeof p === 'string'))) {
      throw new Error(`"paths" of step ${name} must be a list of folders or files`);
    }
  }
} catch (e) {
  console.error(`gate: cannot read harness.json in ${process.cwd()}: ${e.message}`);
  finish('fail', null, 2);
}

// --no-renames, so a file moved between areas counts in both.
function changedFiles() {
  const git = (...a) =>
    execFileSync('git', ['-c', 'core.quotePath=false', ...a], { encoding: 'utf8' }).split('\n').filter(Boolean);
  return [
    ...git('diff', '--name-only', '--no-renames', '--relative', 'HEAD'),
    ...git('ls-files', '--others', '--exclude-standard'),
  ].filter(f => !f.startsWith('docs/plans/'));
}

const under = (file, path) => file === path || file.startsWith(path.endsWith('/') ? path : `${path}/`);

// A changed file that no step claims could affect any of them, so then every step runs.
function affectedSteps() {
  const changed = changedFiles();
  const claimed = f => steps.some(s => s.paths?.some(p => under(f, p)));
  if (!changed.length || !changed.every(claimed)) return steps;
  return steps.filter(s => !s.paths || s.paths.some(p => changed.some(f => under(f, p))));
}

const selected = affected ? affectedSteps() : steps;
const skipped = steps.filter(s => !selected.includes(s)).map(s => s.name);
if (skipped.length) console.log(`gate: skipped, nothing changed in their paths: ${skipped.join(', ')}`);

// The steps belong to the project, which can run these same scripts in its own tests.
const { DELEGATE_CLOSE: _, ...env } = process.env;
for (const { name, run } of selected) {
  ran.push(name);
  console.log(`gate: ${name}: ${run}`);
  const r = spawnSync(run, { shell: true, env, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (r.status !== 0) {
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}${r.error ? r.error.message : ''}`;
    console.log(out.trimEnd().split('\n').slice(-TAIL).join('\n'));
    console.log(`gate: FAIL at ${name}`);
    finish('fail', name, 1);
  }
}
console.log(`gate: pass (${selected.length} of ${steps.length} steps)`);
finish('pass', null, 0);
