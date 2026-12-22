#!/usr/bin/env node
// Eval runner for the edezacas skills.
//
// Runs every case in <skill>/evals/evals.json twice — with the skill and
// without it — grades each assertion with an LLM judge, and writes the
// workspace described in AGENTS.md:
//
//   evals/workspace/iteration-N/<skill>/eval-<id>-<slug>/
//     with_skill/run-K/{outputs,events.jsonl,transcript.md,timing.json,grading.json,baseline.json}
//     with_skill/run-K/{evidence.json,history.pack,process.json}
//     without_skill/{...}
//   evals/workspace/iteration-N/benchmark.json
//
// Usage:
//   node evals/run.mjs                        # every skill, both configs
//   node evals/run.mjs --suite delegate/decisions --dry-run  # offline preview
//   node evals/run.mjs --suite delegate/decisions --grade    # opt into the judge
//   node evals/run.mjs --only tdd             # one skill
//   node evals/run.mjs --only tdd --cases 1   # smoke test
//   node evals/run.mjs --configs with         # skip the baseline
//   node evals/run.mjs --jobs 1 --iteration 3
//   node evals/run.mjs --model claude-opus-5-5  # agent under test; default Sonnet
//   node evals/run.mjs --judge-model claude-sonnet-5-5
//   node evals/run.mjs --budget 1               # USD cap per agent run
//   node evals/run.mjs --runs 5                 # repetitions per case; default 3
//   node evals/run.mjs --only ask-me --id 1,5   # some cases
//   node evals/run.mjs --only ask-me --also tdd  # another skill installed, to see them compete
//   node evals/run.mjs --no-grade               # no judge: enough to measure activation

import { conversationFor, parseRecognition, recognitionPrompt } from './conversation.mjs';
import { committedInputs, defectReview, deliveryCopy, jobState } from './delivery.mjs';
import { recordRun } from './evidence.mjs';
import { replay } from './replay.mjs';
import { expandChecks, cleanEnv, mapValues, parseEvents } from './lib.mjs';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, cp, writeFile, readFile, readdir, realpath, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { parseArgs } from 'node:util';
import os from 'node:os';
import path from 'node:path';

const REPO = path.resolve(import.meta.dirname, '..');
const SKILLS = path.join(REPO, 'skills');
const FIXTURE = path.join(REPO, 'evals', 'fixtures', 'acme-app');
const WORKSPACE = path.join(REPO, 'evals', 'workspace');
const RUN_TIMEOUT_MS = 300_000;
const GRADE_TIMEOUT_MS = 180_000;
const CHECK_TIMEOUT_MS = 120_000;

// ---------------------------------------------------------------- args

const { values } = parseArgs({ options: {
  ...Object.fromEntries(['suite', 'client', 'only', 'cases', 'id', 'jobs', 'configs', 'iteration', 'model',
    'judge-model', 'budget', 'permission-mode', 'runs', 'also'].map(key => [key, { type: 'string' }])),
  'dry-run': { type: 'boolean' }, grade: { type: 'boolean' }, 'no-grade': { type: 'boolean' }, regrade: { type: 'boolean' },
} });
// Everything that depends on the client under test lives in its adapter, one file per
// client in evals/clients/, found here by name: adding a client changes nothing in this file.
const CLIENTS_DIR = path.join(import.meta.dirname, 'clients');
const clients = (await readdir(CLIENTS_DIR)).filter((f) => f.endsWith('.mjs') && !f.endsWith('.test.mjs')).map((f) => f.slice(0, -4));
const { suite = null, regrade = false, 'dry-run': dryRun = false } = values;
if (suite !== null && !/^[\w-]+\/[\w-]+$/.test(suite)) throw new Error('Expected --suite skill/name');
const [suiteSkill, suiteName] = suite?.split('/') ?? [];
const client = values.client ?? (suite ? 'codex' : 'claude');
if (!clients.includes(client)) throw new Error(`Expected --client ${clients.join(', ')}`);
const { default: adapter } = await import(path.join(CLIENTS_DIR, `${client}.mjs`));
const only = values.only ?? suiteSkill ?? null;
if (suite && only !== suiteSkill) throw new Error('--only must match the selected suite');
const defaults = { ...adapter.defaults, ...(suite && adapter.suiteDefaults?.(only)) };
const positive = (key, fallback) => {
  if (values[key] === undefined) return fallback;
  const n = Number(values[key]);
  if (!Number.isSafeInteger(n) || n < 1) throw new Error(`Expected positive --${key}`);
  return n;
};
const caseLimit = positive('cases', Infinity);
const caseIds = values.id?.split(',').map(Number) ?? null;
if (caseIds?.some(id => !Number.isSafeInteger(id) || id < 1)) throw new Error('Expected positive case IDs');
if (values.grade && values['no-grade']) throw new Error('Choose --grade or --no-grade');
const noGrade = Boolean(values['no-grade'] || (suite && !values.grade));
const jobs = positive('jobs', suite ? 1 : 3);
const configs = (values.configs ?? (suite ? 'with' : defaults.configs)).split(',');
const iteration = positive('iteration', null);
const model = values.model ?? defaults.model;
const judgeModel = values['judge-model'] ?? defaults.judgeModel;
const routerModel = defaults.routerModel ?? null;
const budget = values.budget ?? defaults.budget ?? '3';
const permissionMode = values['permission-mode'] ?? defaults.permissionMode;
const repetitions = positive('runs', 3);
const alsoInstall = (values.also ?? defaults.also ?? '').split(',').filter(Boolean);

if (regrade && (dryRun || suite)) throw new Error('--regrade cannot be combined with --dry-run or --suite');
if (!Number.isFinite(Number(budget)) || Number(budget) <= 0) throw new Error('Expected positive --budget');
if (configs.length !== new Set(configs).size || configs.some(c => !['with', 'without'].includes(c))) throw new Error('Expected --configs with,without');

// ------------------------------------------------------------- helpers

// Skills live one level down, in a folder per category. Installed, they are flat, so
// names must be unique across categories.
async function listSkills() {
  const skills = [];
  for (const category of await readdir(SKILLS, { withFileTypes: true })) {
    if (!category.isDirectory()) continue;
    for (const entry of await readdir(path.join(SKILLS, category.name), { withFileTypes: true })) {
      if (entry.isDirectory()) skills.push({ name: entry.name, dir: path.join(SKILLS, category.name, entry.name) });
    }
  }
  const names = skills.map((skill) => skill.name);
  const repeated = names.find((name, i) => names.indexOf(name) !== i);
  if (repeated) throw new Error(`two skills are named ${repeated}`);
  return skills;
}

async function findSkill(name) {
  const skill = (await listSkills()).find((candidate) => candidate.name === name);
  if (!skill) throw new Error(`no skill named ${name}`);
  return skill;
}

// A case names a skill invocation as { invoke, prompt }, and a reply can too; each client
// writes it in its own syntax. `$SKILLS_DIR` in a case is where the client installs skills.
const message = (m) => (typeof m === 'string' ? m : adapter.invocation(m.invoke, m.prompt ?? ''));
const promptOf = (testCase) => message(testCase.invoke ? testCase : testCase.prompt);
const withSkillsDir = (text) => text.replaceAll('$SKILLS_DIR', adapter.skillsDir);
const caseEnv = () => ({ ...cleanEnv(), SKILLS_DIR: adapter.skillsDir ?? '' });

const slug = (s) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);

// What the client installs into the workdir is not the agent's work.
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', '.angular', 'coverage', ...adapter.installDirs]);

async function walk(dir, base = dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full, base)));
    else out.push({ full, rel: path.relative(base, full) });
  }
  return out;
}

// A copy-on-write copy where the filesystem allows it, so every run gets its own
// node_modules cheaply and a run that installs something cannot affect the others.
async function prepareWorkdir(dir) {
  const expected = new Map();
  for (const { full, rel } of await walk(FIXTURE)) {
    const target = path.join(dir, rel);
    await mkdir(path.dirname(target), { recursive: true });
    await cp(full, target);
    expected.set(rel, await readFile(full, 'utf8'));
  }
  copyDependencies(dir);
  return expected;
}

function copyDependencies(dir) {
  execFileSync('cp', ['-a', '--reflink=auto', path.join(FIXTURE, 'node_modules'), dir]);
}

// Files the agent created or changed, with their content, relative to the workdir.
async function collectOutputs(workdir, outputsDir, expected) {
  const changed = [];
  for (const { full, rel } of await walk(workdir)) {
    const content = await readFile(full, 'utf8');
    if (expected.get(rel) === content) continue;
    if (content.length > 200_000) continue;
    const target = path.join(outputsDir, rel);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content);
    changed.push({ rel, content });
  }
  // A file the agent committed and later deleted, such as a finished plan, is shown in
  // its last version, so the judge can still grade it. Fixture files deleted are
  // already reported through the baseline.
  const git = (...argv) => execFileSync('git', argv, { cwd: workdir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  let commit = null;
  const seen = new Set();
  for (const line of git('log', '--all', '--diff-filter=D', '--name-only', '--format=@%H').split('\n')) {
    if (line.startsWith('@')) { commit = line.slice(1); continue; }
    const file = line.trim();
    if (!file || seen.has(file) || expected.has(file) || existsSync(path.join(workdir, file))) continue;
    seen.add(file);
    let content;
    try { content = git('show', `${commit}^:${file}`); } catch { continue; }
    if (content.length > 200_000) continue;
    const rel = `${file} [deleted in commit ${commit.slice(0, 7)}; last version]`;
    const target = path.join(outputsDir, rel);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content);
    changed.push({ rel, content });
  }
  return changed;
}

// Each workdir is its own repo, so an agent that branches or commits stays inside it.
function initGit(cwd) {
  const git = (...argv) => execFileSync('git', argv, { cwd, stdio: 'ignore' });
  git('init', '-q', '-b', 'main');
  git('add', '-A');
  git('-c', 'user.name=eval', '-c', 'user.email=eval@example.invalid', 'commit', '-q', '-m', 'fixture');
}

// Commands that decide a result with no judge. A check's `files` come from
// evals/hidden/, are copied only now, and so were never visible to the agent.
async function runChecks(testCase, workdir, skillDir) {
  const results = [];
  for (const check of testCase.checks ?? []) {
    for (const file of check.files ?? []) {
      const target = path.join(workdir, file.slice(file.indexOf('/hidden/') + 8));
      await mkdir(path.dirname(target), { recursive: true });
      await cp(path.join(skillDir, file), target, { force: true });
    }
    let passed = true;
    let output = '';
    try {
      output = execFileSync('bash', ['-c', check.run], {
        cwd: workdir,
        env: caseEnv(),
        timeout: CHECK_TIMEOUT_MS,
        stdio: ['ignore', 'pipe', 'pipe'],
      }).toString();
    } catch (err) {
      passed = false;
      output = `${err.stdout ?? ''}${err.stderr ?? ''}${err.message}`;
    }
    results.push({ name: check.name, passed, mutant: check.mutant, reference: check.reference, output: output.slice(-2000) });
  }
  return results;
}

// A delivery also has to come from a verified job and respect the process. A record that
// cannot decide is left out and named, so it counts neither for nor against the run.
function deliveryChecks(evidence, verified) {
  const checks = [{ name: 'the job is verified at the delivered commit', passed: verified, output: '' }];
  for (const { property, path: file, outcome, ...detail } of replay(evidence).results) {
    const name = ['process:', property, file].filter(Boolean).join(' ');
    if (outcome === 'unknown') console.warn(`  WARNING ${name}: the records cannot decide it`);
    else checks.push({ name, passed: outcome === 'pass', output: JSON.stringify({ outcome, ...detail }) });
  }
  return checks;
}

// Extra input files for a case, copied into the workdir by basename.
async function copyCaseFiles(testCase, workdir, skillDir, expected) {
  for (const file of testCase.files ?? []) {
    const source = path.join(skillDir, file);
    if (!existsSync(source)) throw new Error(`missing eval file: ${file}`);
    // evals/files/src/user.ts lands at src/user.ts, so a case can supply files
    // where the prompt expects them.
    const rel = file.includes('/files/') ? file.slice(file.indexOf('/files/') + 7) : path.basename(file);
    const target = path.join(workdir, rel);
    await mkdir(path.dirname(target), { recursive: true });
    // A case file can be a symlink to the skill's own asset, so the two never drift apart.
    await cp(source, target, { force: true, dereference: true });
    expected.set(rel, await readFile(source, 'utf8'));
  }
}

// A case's `uncommitted` files, each { file, as }, land after the fixture commit, so the
// run starts with a change in the working tree over a clean HEAD. That is what an agent
// asked to review a change needs: a base and a diff. They land after the install too, so
// one under $SKILLS_DIR/<skill>/ replaces the installed file, for a variant of a skill.
async function copyUncommitted(testCase, workdir, skillDir, expected) {
  for (const entry of testCase.uncommitted ?? []) {
    const { file } = entry;
    const as = withSkillsDir(entry.as);
    const source = path.join(skillDir, file);
    if (!existsSync(source)) throw new Error(`missing eval file: ${file}`);
    const target = path.join(workdir, as);
    await mkdir(path.dirname(target), { recursive: true });
    await cp(source, target, { force: true, dereference: true });
    expected.set(as, await readFile(source, 'utf8'));
  }
}

// A case's `setup` is a Bash script that runs in the workdir once everything is installed, for a
// start that plain files cannot give, such as a work left half done on its own branch.
async function runSetup(testCase, workdir, skillDir, expected) {
  if (!testCase.setup) return;
  const author = { NAME: 'eval', EMAIL: 'eval@example.invalid' };
  const env = caseEnv();
  if (adapter.setupSkillsDir) env.SKILLS_DIR = adapter.setupSkillsDir;
  for (const role of ['AUTHOR', 'COMMITTER']) for (const key in author) env[`GIT_${role}_${key}`] = author[key];
  execFileSync('bash', ['-e', path.join(skillDir, testCase.setup)], { cwd: workdir, env, timeout: CHECK_TIMEOUT_MS, stdio: 'pipe' });
  for (const { full, rel } of await walk(workdir)) expected.set(rel, await readFile(full, 'utf8'));
}

// -------------------------------------------------------------- grading

// An assertion is either a string or { text, guardrail: true }. Guardrails encode a
// rule the current model already follows; they are reported apart from the
// assertions that can actually fail because of the skill.
const assertionText = (a) => (typeof a === 'string' ? a : a.text);
const isGuardrail = (a) => typeof a === 'object' && a.guardrail === true;

// The judge reads whole files up to a total size. A file that does not fit is left out and
// named, to the judge and in grading.json: cut without notice, it would read as never written.
const JUDGE_FILE_CHARS = 8000;
const JUDGE_FILES_CHARS = 48_000;

function judgedFiles(files) {
  const shown = [];
  const leftOut = [];
  let size = 0;
  for (const f of files) {
    const part = `--- ${f.rel} ---\n${f.content.slice(0, JUDGE_FILE_CHARS)}${f.content.length > JUDGE_FILE_CHARS ? '\n[truncated]' : ''}`;
    if (size + part.length > JUDGE_FILES_CHARS) {
      leftOut.push(f.rel);
      continue;
    }
    shown.push(part);
    size += part.length + 2;
  }
  return { block: shown.join('\n\n') || '(none)', leftOut };
}

function gradingPrompt(testCase, response, files, baseline = [], activity = null) {
  const { block: fileBlock, leftOut } = judgedFiles(files);
  // Input files the agent did not touch, so "leaves X unchanged" and "keeps the old
  // records" are verifiable instead of failing for lack of a baseline.
  const label = {
    deleted: 'DELETED by the agent',
    modified: 'ORIGINAL INPUT, NOW MODIFIED',
    unchanged: 'UNCHANGED from the input',
  };
  const baselineBlock = baseline.length
    ? baseline
        .map((b) =>
          b.state === 'deleted'
            ? `--- ${b.rel} --- ${label.deleted}`
            : `--- ${b.rel} --- ${label[b.state]}\n${b.content.slice(0, 2000)}${
                b.content.length > 2000 ? '\n[truncated]' : ''
              }`,
        )
        .join('\n\n')
        .slice(0, 16_000)
    : '(none)';
  return [
    'You are grading one agent response against a list of assertions.',
    '',
    `TASK GIVEN TO THE AGENT:\n${promptOf(testCase)}`,
    '',
    `WHAT A GOOD RESULT LOOKS LIKE:\n${testCase.expected_output}`,
    '',
    `AGENT RESPONSE:\n${response || '(the agent produced no text)'}`,
    '',
    `FILES THE AGENT CREATED OR MODIFIED, WITH THEIR CONTENT:\n${fileBlock}`,
    '',
    ...(leftOut.length
      ? [`FILES THE AGENT ALSO CREATED OR MODIFIED, NOT SHOWN FOR SIZE. They exist, and their content cannot be checked:\n${leftOut.map((f) => `- ${f}`).join('\n')}`, '']
      : []),
    `FILES PROVIDED AS INPUT, WITH THEIR ORIGINAL CONTENT:\n${baselineBlock}`,
    '',
    ...(activity ? [activity, ''] : []),
    'ASSERTIONS:',
    ...testCase.assertions.map((a, i) => `${i + 1}. ${assertionText(a)}`),
    '',
    'Rules: a PASS needs concrete evidence quoted from the response or from a file.',
    'If the evidence is missing, ambiguous, or only implied, it is a FAIL. Do not give',
    'the benefit of the doubt. For assertions phrased as "does not do X", pass only when',
    'the response and the files can be checked and X is absent.',
    'A file marked UNCHANGED from the input is evidence that the agent left it alone, a file',
    'marked DELETED was removed, and a file marked ORIGINAL INPUT, NOW MODIFIED states how it',
    'read before the agent worked, for comparison with its current content.',
    '',
    'Answer with ONLY this JSON, no prose and no code fences:',
    '{"assertion_results":[{"text":"<assertion>","passed":true,"evidence":"<quote or reference>"}],"summary":{"passed":0,"failed":0,"total":0,"pass_rate":0}}',
  ].join('\n');
}

function parseGrading(raw) {
  const text = raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

function summarizeGrading(grading, testCase) {
  const results = grading?.assertion_results ?? [];
  const guardrailTexts = new Set((testCase?.assertions ?? []).filter(isGuardrail).map(assertionText));
  const signal = results.filter((r) => !guardrailTexts.has(r.text));
  const guardrail = results.filter((r) => guardrailTexts.has(r.text));
  const passed = results.filter((r) => r.passed).length;
  return {
    assertion_results: results,
    summary: {
      passed,
      failed: results.length - passed,
      total: results.length,
      pass_rate: results.length ? passed / results.length : 0,
      skill_signal: {
        passed: signal.filter((r) => r.passed).length,
        total: signal.length,
      },
      guardrail: {
        passed: guardrail.filter((r) => r.passed).length,
        total: guardrail.length,
      },
    },
  };
}

// ---------------------------------------------------------------- stats

function statsOf(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length / 2;
  const median = Number.isInteger(middle)
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[Math.floor(middle)];
  const round = (x) => +x.toFixed(4);
  return { median: round(median), min: round(sorted[0]), max: round(sorted.at(-1)), n: sorted.length };
}

const QUALITY = {
  pass_rate: (s) => s.pass_rate,
  skill_signal: (s) => (s.skill_signal.total ? s.skill_signal.passed / s.skill_signal.total : null),
  guardrail: (s) => (s.guardrail.total ? s.guardrail.passed / s.guardrail.total : null),
};

const EFFICIENCY = {
  time_seconds: (t) => t.duration_ms / 1000,
  turns: (t) => t.turns,
  tool_calls: (t) => t.tool_calls,
  input_tokens: (t) => t.input_tokens,
  output_tokens: (t) => t.output_tokens,
  cache_read_tokens: (t) => t.cache_read_tokens,
  cache_write_tokens: (t) => t.cache_write_tokens,
  total_tokens: (t) => t.total_tokens,
  cache_hit_rate: (t) => t.cache_hit_rate,
  peak_context_tokens: (t) => t.peak_context_tokens,
  cost_usd: (t) => t.cost_usd,
  main_cost_before_first_delegation_usd: (t) => t.main_cost_before_first_delegation_usd,
  main_cost_after_first_delegation_usd: (t) => t.main_cost_after_first_delegation_usd,
};

// A seeded error only counts as caught if the tests also pass on correct code: tests
// that fail on everything would otherwise look as if they caught every error.
const validChecks = (checks = []) =>
  checks.some((c) => c.reference && !c.passed) ? checks.filter((c) => !c.mutant) : checks;

// How often each assertion passed: one that neither always passes nor always fails is noise.
function tally(results, label) {
  const entries = new Map();
  for (const r of results) {
    const entry = entries.get(r[label]) ?? { [label]: r[label], passed: 0, total: 0 };
    entry.passed += r.passed ? 1 : 0;
    entry.total += 1;
    entries.set(r[label], entry);
  }
  return [...entries.values()];
}

// A model a run did not use counts as zero in that run, so the medians stay over the same runs.
function byModelStats(runs) {
  const models = [...new Set(runs.flatMap((r) => Object.keys(r.timing.by_model ?? {})))];
  return Object.fromEntries(
    models.map((m) => [
      m,
      {
        total_tokens: statsOf(runs.map((r) => r.timing.by_model?.[m]?.total_tokens ?? 0)),
        cost_usd: statsOf(runs.map((r) => r.timing.by_model?.[m]?.cost_usd ?? 0)),
      },
    ]),
  );
}

function configStats(runs) {
  if (!runs.length) return null;
  const graded = runs.filter((r) => r.grading?.summary?.total);
  // A killed or failed run stopped early: its numbers would look efficient.
  const complete = runs.filter((r) => !r.timing.timed_out && !r.timing.run_error);
  return {
    runs: runs.length,
    ungraded_runs: runs.length - graded.length,
    incomplete_runs: runs.length - complete.length,
    skill_read_runs: !adapter.measures.skillRead ? null : runs.filter((r) => r.timing.skill_read).length,
    quality: {
      ...mapValues(QUALITY, (metric) =>
        statsOf(graded.map((r) => metric(r.grading.summary)).filter((v) => v !== null)),
      ),
      checks_pass_rate: statsOf(
        runs
          .map((r) => validChecks(r.checks))
          .filter((checks) => checks.length)
          .map((checks) => checks.filter((c) => c.passed).length / checks.length),
      ),
    },
    efficiency_of_complete_runs: mapValues(EFFICIENCY, (metric) =>
      // A metric a run does not have, such as a split with no delegation, is left out.
      statsOf(complete.map((r) => metric(r.timing)).filter((v) => v !== null && v !== undefined)),
    ),
    by_model_of_complete_runs: byModelStats(complete),
    assertions: tally(graded.flatMap((r) => r.grading.assertion_results), 'text'),
    checks: tally(runs.flatMap((r) => validChecks(r.checks)), 'name'),
    red_in_same_command_runs: runs.filter((r) => r.timing.red_in_same_command).length,
    red_before_code: tally(
      runs
        .filter((r) => r.timing.red_before_code === true || r.timing.red_before_code === false)
        .map((r) => ({ name: 'red_before_code', passed: r.timing.red_before_code })),
      'name',
    )[0] ?? null,
  };
}

// `separated` says the two ranges do not overlap. With one run per config any
// difference would look separated, so it stays null.
function compare(a, b) {
  if (!a || !b) return null;
  return {
    delta: +(a.median - b.median).toFixed(4),
    separated: a.n > 1 && b.n > 1 ? a.min > b.max || a.max < b.min : null,
  };
}

function caseStats(runs) {
  const withSkill = configStats(runs.filter((r) => r.config === 'with_skill'));
  const without = configStats(runs.filter((r) => r.config === 'without_skill'));
  const groups = ['quality', 'efficiency_of_complete_runs'];
  const delta =
    withSkill && without
      ? Object.assign(
          {},
          ...groups.map((g) => mapValues(withSkill[g], (stat, k) => compare(stat, without[g][k]))),
        )
      : null;
  return { id: runs[0].id, with_skill: withSkill, without_skill: without, delta };
}

// Across cases only what can be counted: an average over different tasks hides
// which one moved, so the per-case numbers remain the result.
function deltaSummary(cases) {
  const compared = cases.filter((c) => c.delta);
  if (!compared.length) return null;
  return mapValues(compared[0].delta, (_, metric) => {
    const deltas = compared.map((c) => c.delta[metric]).filter(Boolean);
    return {
      median_delta: statsOf(deltas.map((d) => d.delta))?.median ?? null,
      cases_higher: deltas.filter((d) => d.separated && d.delta > 0).length,
      cases_lower: deltas.filter((d) => d.separated && d.delta < 0).length,
      cases_not_separated: deltas.filter((d) => !d.separated).length,
    };
  });
}

function benchmark(runs) {
  const ids = [...new Set(runs.map((r) => r.id))].sort((a, b) => a - b);
  const cases = ids.map((id) => caseStats(runs.filter((r) => r.id === id)));
  return {
    total_runs: runs.length,
    agent_cost_usd: !adapter.measures.cost ? null : +runs.reduce((sum, r) => sum + r.timing.cost_usd, 0).toFixed(4),
    judge_cost_usd: !adapter.measures.cost ? null : +runs.reduce((sum, r) => sum + (r.grading?.judge_cost_usd ?? 0), 0).toFixed(4),
    agent_cost_usd_by_model: runs.reduce((sums, r) => {
      for (const [m, u] of Object.entries(r.timing.by_model ?? {})) sums[m] = +((sums[m] ?? 0) + u.cost_usd).toFixed(4);
      return sums;
    }, {}),
    delta_summary: deltaSummary(cases),
    cases,
  };
}

function printSummary(name, { cases, agent_cost_usd, judge_cost_usd }) {
  console.log(`${name}: agent ${agent_cost_usd == null ? 'cost unavailable' : '$' + agent_cost_usd}, judge ${judge_cost_usd == null ? 'cost unavailable' : '$' + judge_cost_usd}`);
  const show = (s) => (s ? `${s.median} [${s.min}-${s.max}]` : '-');
  for (const c of cases) {
    const d = c.delta?.pass_rate;
    console.log(
      `${name} #${c.id}  pass with ${show(c.with_skill?.quality.pass_rate)}` +
        `  without ${show(c.without_skill?.quality.pass_rate)}` +
        (d ? `  delta ${d.delta}${d.separated ? ' separated' : ''}` : '') +
        ` checks ${show(c.with_skill?.quality.checks_pass_rate)}`,
    );
  }
}

// ------------------------------------------------------------------ run

async function nextIteration() {
  const existing = existsSync(WORKSPACE) ? await readdir(WORKSPACE) : [];
  const used = existing.map((d) => Number(String(d).match(/^iteration-(\d+)$/)?.[1] ?? 0));
  return iteration ? Number(iteration) : Math.max(0, ...used) + 1;
}

async function gradeCase(testCase, config, response, files, dir, baseline) {
  let raw = '';
  let parsed = null;
  const attempts = [];
  // Outside this repo, so the judge does not load its CLAUDE.md.
  const judgeDir = await mkdtemp(path.join(os.tmpdir(), 'ai-factory-judge-'));
  const eventsFile = path.join(dir, 'events.jsonl');
  const events = existsSync(eventsFile) ? parseEvents(await readFile(eventsFile, 'utf8')) : null;
  const activity = await adapter.activity(events, dir);
  for (const attempt of [1, 2]) {
    const { text, cost, total_tokens, stderr, timedOut } = await adapter.judge({
      model: judgeModel,
      cwd: judgeDir,
      timeout: GRADE_TIMEOUT_MS,
      prompt:
        gradingPrompt(testCase, response, files, baseline, activity) +
        (attempt === 2 ? '\n\nPrevious answer was not valid JSON. Answer with the JSON object only.' : ''),
    });
    raw = text;
    attempts.push({ cost_usd: cost, total_tokens: total_tokens ?? null, timed_out: timedOut });
    if (stderr.trim()) await writeFile(path.join(dir, `grading_stderr_${attempt}.log`), stderr);
    if (timedOut) continue;
    parsed = parseGrading(raw);
    if (parsed?.assertion_results?.length) break;
  }

  await rm(judgeDir, { recursive: true, force: true });
  await writeFile(path.join(dir, 'grading_raw.md'), raw + '\n');
  const grading = parsed?.assertion_results?.length
    ? summarizeGrading(parsed, testCase)
    : {
        assertion_results: [],
        summary: { passed: 0, failed: 0, total: 0, pass_rate: 0, skill_signal: { passed: 0, total: 0 }, guardrail: { passed: 0, total: 0 } },
        error: 'unparseable',
      };
  grading.judge_attempts = attempts;
  const sum = key => attempts.every(a => Number.isFinite(a[key])) ? attempts.reduce((n, a) => n + a[key], 0) : null;
  grading.judge_cost_usd = sum('cost_usd');
  grading.judge_total_tokens = sum('total_tokens');
  grading.files_left_out = judgedFiles(files).leftOut;
  if (grading.files_left_out.length) {
    console.warn(`  WARNING ${path.relative(WORKSPACE, dir)}: the judge did not see ${grading.files_left_out.join(', ')}`);
  }
  await writeFile(path.join(dir, 'grading.json'), JSON.stringify(grading, null, 2) + '\n');
  return grading;
}

// Ask a small model about questions no rule matches. Null when the case describes no topics.
async function recognize(testCase, response, questions) {
  const prompt = recognitionPrompt(testCase.conversation, response, questions);
  if (!prompt) return null;
  const cwd = await mkdtemp(path.join(os.tmpdir(), 'ai-factory-router-'));
  try {
    const { text, cost, total_tokens, timedOut } = await adapter.judge({ prompt, model: routerModel, cwd, timeout: GRADE_TIMEOUT_MS });
    const found = parseRecognition(testCase.conversation, questions, text);
    return { found, call: { model: routerModel, questions, answer: text, picked: Object.fromEntries(found),
      cost_usd: cost, total_tokens, timed_out: timedOut } };
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}

// Capture each turn before deciding whether to resume the same session.
async function converse(testCase, cwd, record, skillName) {
  const turns = [];
  const recognitions = [];
  let session = null;
  let next = { input: promptOf(testCase) };
  try {
    while (next.input !== undefined) {
      const { input } = next;
      const timeout = testCase.timeout_s ? testCase.timeout_s * 1000 : RUN_TIMEOUT_MS;
      const turn = await adapter.turn({ cwd, input, session, timeout, model, permissionMode, budget,
        siblings: testCase.delivery ? path.dirname(cwd) : null });
      const events = parseEvents(turn.stdout);
      const { text: response, finalMessage = response, metrics } = adapter.summarize(events, skillName);
      const observed = adapter.observe({ events, cwd, rows: turn.rows, number: turns.length + 1 });
      const saved = await record.observe({ ...next, response: testCase.route ? finalMessage : response,
        session: turn.session, failure: turn.failure, duration_ms: turn.durationMs,
        timed_out: turn.timedOut, tool_calls: metrics.tool_calls, ...observed });
      turns.push({ ...turn, input, response });
      session = turn.session;
      if (turn.failure || (testCase.until && untilReached(testCase.until, cwd))) break;
      if (testCase.route) {
        next = testCase.route(saved);
        const recognized = next.open && await recognize(testCase, finalMessage, next.open);
        if (recognized) {
          recognitions.push({ turn: turns.length, ...recognized.call });
          next = testCase.route(saved, recognized.found);
        }
      } else {
        const reply = testCase.replies?.[turns.length - 1];
        if (reply === undefined) break;
        next = { input: message(reply) };
      }
    }
  } finally {
    await adapter.finish(cwd);
  }
  const evidence = await record.finish(next.routing);
  return { turns, routing: next.routing, recognitions, evidence };
}

function untilReached(command, cwd) {
  try {
    execFileSync('bash', ['-c', command], { cwd, env: caseEnv(), timeout: CHECK_TIMEOUT_MS, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

async function runCase(skill, testCase, itDir, repetition, caseConfigs, onResult) {
  // Named after the invocation too, so a folder keeps its name whatever the client.
  const caseDir = path.join(itDir, slug(skill.name), `eval-${testCase.id}-${slug(`${testCase.invoke ?? ''} ${testCase.prompt}`)}`);

  const runs = [];
  async function evaluate(config, workdir) {
    const name = config === 'with' ? 'with_skill' : 'without_skill';
    const dir = path.join(caseDir, name, `run-${repetition}`);
    await mkdir(dir, { recursive: true });
    let expected = await prepareWorkdir(workdir);
    await copyCaseFiles(testCase, workdir, skill.dir, expected);
    initGit(workdir);
    await adapter.prepare(workdir, { skill, config, testCase, also: await Promise.all(alsoInstall.map(findSkill)) });
    await copyUncommitted(testCase, workdir, skill.dir, expected);
    await runSetup(testCase, workdir, skill.dir, expected);
    const outputsDir = path.join(dir, 'outputs');
    await mkdir(outputsDir, { recursive: true });

    const record = await recordRun(workdir, dir, testCase.process, { worktrees: testCase.delivery === 'worktree' });
    const started = Date.now();
    const { turns, routing, recognitions, evidence } = await converse(testCase, workdir, record, skill.name);
    const stdout = turns.map((t) => t.stdout).join('');
    const stderr = turns.map((t) => t.stderr).join('');
    const timedOut = turns.some((t) => t.timedOut);
    const { metrics } = adapter.summarize(parseEvents(stdout), skill.name);
    metrics.replies_sent = turns.length - 1;
    // The judge reads every turn, with the reply that started it.
    const text = turns.map((t, i) => (i ? `--- user: ${t.input} ---\n\n` : '') + t.response).join('\n\n');
    await writeFile(path.join(dir, 'events.jsonl'), stdout);
    if (stderr.trim()) await writeFile(path.join(dir, 'stderr.log'), stderr);

    // A failed run is still graded and checked, marked so its numbers stay out of efficiency.
    metrics.run_error ??= turns.at(-1).failure;
    if (routing) metrics.run_error = `Reply routing: ${routing.reason} at turn ${routing.turn}`;
    const timing = { ...metrics, duration_ms: Date.now() - started, timed_out: timedOut };
    if (recognitions.length) {
      timing.router_cost_usd = recognitions.every(r => Number.isFinite(r.cost_usd)) ? recognitions.reduce((n, r) => n + r.cost_usd, 0) : null;
      await writeFile(path.join(dir, 'recognitions.json'), JSON.stringify(recognitions, null, 2) + '\n');
    }
    await writeFile(path.join(dir, 'transcript.md'), text + '\n');
    await writeFile(path.join(dir, 'timing.json'), JSON.stringify(timing, null, 2) + '\n');
    let target = workdir;
    let verified = false;
    let state = null;
    if (testCase.delivery) {
      let delivery;
      try {
        const { job, cwd } = await deliveryCopy(workdir, dir, evidence);
        ({ verified, state } = await jobState(workdir, job));
        delivery = { ...job, state };
        target = cwd;
      } catch (error) {
        delivery = { error: error.message };
        timing.run_error = [timing.run_error, 'Invalid delivery: ' + error.message].filter(Boolean).join('\n');
        target = null;
      }
      await writeFile(path.join(dir, 'delivery.json'), JSON.stringify(delivery, null, 2) + '\n');
      if (target) {
        expected = committedInputs(target, delivery.base);
        copyDependencies(target);
      }
    }
    const files = target ? await collectOutputs(target, outputsDir, expected) : [];
    await adapter.afterRun({ stdout, workdir, dir, lastTurn: turns.at(-1) });
    const changed = new Set(files.map((f) => f.rel));
    const baselineOf = () => target ? [...expected].map(([rel, content]) => ({
      rel,
      content,
      state: changed.has(rel) ? 'modified' : existsSync(path.join(target, rel)) ? 'unchanged' : 'deleted',
    })) : [];
    // Hidden checks may modify the disposable copy after the delivered files were collected.
    const delivered = testCase.delivery ? baselineOf() : null;
    const checksStarted = Date.now();
    const checks = target ? await runChecks(testCase, target, skill.dir)
      : [{ name: 'delivery', passed: false, output: timing.run_error }];
    if (target && testCase.delivery) {
      checks.push(...deliveryChecks(evidence, verified));
      if (testCase.seeded_defect) checks.push(defectReview(evidence, state));
    }
    timing.checks_ms = Date.now() - checksStarted;
    await writeFile(path.join(dir, 'checks.json'), JSON.stringify(checks, null, 2) + '\n');
    const baseline = delivered ?? baselineOf();
    // Kept so --regrade shows the judge the same input files as the first grading did.
    await writeFile(path.join(dir, 'baseline.json'), JSON.stringify(baseline) + '\n');
    if (!testCase.delivery) await rm(workdir, { recursive: true, force: true });

    const judgeStarted = Date.now();
    let grading;
    if (!target || noGrade || !testCase.assertions?.length) {
      grading = { ...summarizeGrading(null, testCase), skipped: true };
      await writeFile(path.join(dir, 'grading.json'), JSON.stringify(grading, null, 2) + '\n');
    } else {
      grading = await gradeCase(testCase, config, text, files, dir, baseline);
    }
    timing.judge_ms = grading.skipped ? 0 : Date.now() - judgeStarted;
    await writeFile(path.join(dir, 'timing.json'), JSON.stringify(timing, null, 2) + '\n');
    runs.push({ skill: skill.name, id: testCase.id, config: name, repetition, timing, grading, checks });

    onResult();
    const s = grading.summary;
    console.log(
      `  ${skill.name} #${testCase.id} ${name.padEnd(13)} run ${repetition}  ${grading.skipped ? 'judge off' : s.passed + '/' + s.total + ' pass'}  ` +
        `checks ${checks.filter((c) => c.passed).length}/${checks.length}  ` +
        `${(timing.duration_ms / 1000).toFixed(1)}s  ${timing.turns} turns  ${timing.total_tokens} tok  ` +
        `cache ${timing.cache_hit_rate}  $${timing.cost_usd?.toFixed(3) ?? 'unknown'}  skill_read=${timing.skill_read}` +
        (timing.run_error ? `  ERROR: ${timing.run_error}` : ''),
    );
  }
  for (const config of caseConfigs) {
    // Keep sibling job and task worktrees inside a private root, outside this repo.
    const root = await mkdtemp(path.join(os.tmpdir(), 'ai-factory-eval-'));
    if (!testCase.delivery) {
      await evaluate(config, root);
      continue;
    }
    try {
      const workdir = path.join(await realpath(root), 'original');
      await mkdir(workdir);
      await evaluate(config, workdir);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }
  return runs;
}

// Rebuild the run list of an existing iteration from disk.
async function loadRuns(itDir) {
  const runs = [];
  for (const skill of await readdir(itDir, { withFileTypes: true })) {
    if (!skill.isDirectory() || skill.name === 'skills') continue;
    for (const dir of await readdir(path.join(itDir, skill.name), { withFileTypes: true })) {
      if (!dir.isDirectory()) continue;
      for (const config of ['with_skill', 'without_skill']) {
        const configDir = path.join(itDir, skill.name, dir.name, config);
        if (!existsSync(configDir)) continue;
        for (const repetition of await readdir(configDir)) {
          const runDir = path.join(configDir, repetition);
          if (!existsSync(path.join(runDir, 'timing.json'))) continue;
          runs.push({
            skill: skill.name,
            id: Number(dir.name.split('-')[1]),
            config,
            repetition: Number(repetition.split('-')[1]),
            timing: JSON.parse(await readFile(path.join(runDir, 'timing.json'), 'utf8')),
            grading: existsSync(path.join(runDir, 'grading.json'))
              ? JSON.parse(await readFile(path.join(runDir, 'grading.json'), 'utf8'))
              : null,
            checks: existsSync(path.join(runDir, 'checks.json'))
              ? JSON.parse(await readFile(path.join(runDir, 'checks.json'), 'utf8'))
              : [],
            runDir,
          });
        }
      }
    }
  }
  return runs;
}

async function writeBenchmark(runs, itDir, meta) {
  const perSkill = {};
  for (const name of new Set(runs.map((r) => r.skill))) {
    perSkill[name] = benchmark(runs.filter((r) => r.skill === name));
    printSummary(name, perSkill[name]);
  }
  await writeFile(
    path.join(itDir, 'benchmark.json'),
    JSON.stringify({ ...meta, per_skill: perSkill }, null, 2) + '\n',
  );
}

async function regradeIteration(itDir) {
  const meta = JSON.parse(await readFile(path.join(itDir, 'benchmark.json'), 'utf8'));
  if ((meta.client ?? 'claude') !== client) throw new Error('Use --client ' + meta.client + ' to regrade this iteration');
  const runs = await loadRuns(itDir);
  // Only what the judge failed on: a run made with --no-grade stays without a judge.
  const broken = runs.filter((r) => !r.grading || r.grading.error);
  console.log(`iteration ${path.basename(itDir)}: ${broken.length} run(s) to re-grade`);
  for (const run of broken) {
    const skill = await findSkill(run.skill);
    const { evals } = JSON.parse(await readFile(path.join(skill.dir, 'evals', 'evals.json'), 'utf8'));
    const testCase = evals.find((e) => e.id === run.id);
    const transcript = await readFile(path.join(run.runDir, 'transcript.md'), 'utf8');
    const outputsDir = path.join(run.runDir, 'outputs');
    const files = existsSync(outputsDir)
      ? await Promise.all(
          (await walk(outputsDir)).map(async (f) => ({
            rel: f.rel,
            content: await readFile(f.full, 'utf8'),
          })),
        )
      : [];
    const baselineFile = path.join(run.runDir, 'baseline.json');
    const baseline = existsSync(baselineFile) ? JSON.parse(await readFile(baselineFile, 'utf8')) : undefined;
    if (!baseline) console.warn(`  WARNING ${run.runDir}: no baseline.json, so the judge does not see the input files`);
    run.grading = await gradeCase(testCase, run.config, transcript.trim(), files, run.runDir, baseline);
    console.log(`  re-graded ${run.skill} #${run.id} ${run.config}: ${run.grading.summary.passed}/${run.grading.summary.total}`);
  }
  await writeBenchmark(runs, itDir, {
    ...meta,
    client,
    regraded_at: new Date().toISOString(),
    // The runs graded now may have a different judge from the rest.
    ...(broken.length ? { regraded_runs: broken.length, regrade_judge_model: judgeModel ?? `${client} default model` } : {}),
  });
  console.log('benchmark rebuilt');
}

// A colon followed by a space in an unquoted value is invalid YAML. Claude Code loads
// such a skill anyway, so it would pass every eval and fail in stricter tools.
async function checkHeaders() {
  for (const skill of await listSkills()) {
    const file = path.join(skill.dir, 'SKILL.md');
    if (!existsSync(file)) continue;
    const description = (await readFile(file, 'utf8')).match(/^description: (.*)$/m)?.[1];
    if (!description) throw new Error(`${file}: no description`);
    if (!/^["']/.test(description) && /: |:$/.test(description)) {
      throw new Error(`${file}: the description has an unquoted colon, which is invalid YAML`);
    }
  }
}

async function main() {
  const started = Date.now();
  const options = { args: Object.keys(values).map(key => '--' + key), suite, only, configs, alsoInstall, caseIds, regrade, noGrade, dryRun };
  await checkHeaders();
  if (regrade) {
    await adapter.preflight(options);
    const it = iteration ?? (await nextIteration()) - 1;
    return regradeIteration(path.join(WORKSPACE, `iteration-${it}`));
  }
  const skills = (await listSkills())
    .filter(skill => existsSync(path.join(skill.dir, 'evals', 'evals.json')))
    .filter(skill => !only || skill.name === only);
  if (!skills.length) throw new Error(`no skill matches --only ${only}`);

  const judge = noGrade ? 'off' : judgeModel ?? 'client default';
  console.log(`${client} · ${model ?? 'client default'} · judge ${judge} · ${permissionMode} · configs: ${configs.join(',')} · runs: ${repetitions} · jobs: ${jobs} · also: ${alsoInstall.join(',') || 'none'}`);
  if (adapter.measures.cost) console.log(`budget: $${budget} per agent invocation`);
  const queue = [];
  for (const skill of skills) {
    const data = JSON.parse(await readFile(path.join(skill.dir, 'evals', 'evals.json'), 'utf8'));
    const ids = data.suites?.[suiteName];
    if (suite && !Array.isArray(ids)) throw new Error(`Unknown suite ${suite}`);
    const cases = expandChecks(data);
    if (suite && ids.some(id => !cases.some(c => c.id === id))) throw new Error(`Unknown case ID in ${suite}`);
    const selected = cases.filter(c => (!suite || ids.includes(c.id)) && (!caseIds || caseIds.includes(c.id))).slice(0, caseLimit);
    const excluded = cases.filter(c => !selected.includes(c)).map(c => c.id);
    if (excluded.length) console.log(`- ${skill.name} excluded by ${suite ? 'suite ' + suite + ' or ' : ''}selectors: ${excluded.join(',')}`);
    for (const testCase of selected) {
      if (testCase.delivery !== undefined && testCase.delivery !== 'worktree') {
        throw new Error(`Unknown delivery mode for case ${testCase.id}`);
      }
      testCase.route = conversationFor(testCase);
      const caseConfigs = configs.filter(config => {
        const reason = adapter.supports(testCase, config);
        if (reason) console.log(`- ${skill.name} #${testCase.id} ${config}: skipped on ${client}, ${reason}`);
        return !reason;
      });
      if (!caseConfigs.length) continue;
      console.log(`- ${skill.name} #${testCase.id} ${caseConfigs.join(',')} · ${testCase.checks.length} checks · ${noGrade ? 0 : testCase.assertions?.length ?? 0} assertions`);
      for (let repetition = 1; repetition <= repetitions; repetition++) {
        queue.push({ skill, testCase, repetition, caseConfigs });
      }
    }
  }
  if (!queue.length) throw new Error('No runnable cases match this selection');
  console.log(`${queue.reduce((n, item) => n + item.caseConfigs.length, 0)} agent runs`);
  await adapter.preflight(options);
  if (dryRun) return;

  // Reject stale packages before preparing the workspace.
  execFileSync(process.execPath, [path.join(REPO, 'scripts', 'build.mjs'), '--check', adapter.package], { stdio: 'inherit' });
  if (!existsSync(path.join(FIXTURE, 'node_modules'))) {
    execFileSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: FIXTURE, stdio: 'inherit' });
  }
  const it = await nextIteration();
  const itDir = path.join(WORKSPACE, `iteration-${it}`);
  await mkdir(itDir, { recursive: true });
  for (const skill of skills) await cp(skill.dir, path.join(itDir, 'skills', skill.name), { recursive: true });

  console.log(`iteration-${it}`);
  const runs = [];
  const meta = {
    client,
    suite, jobs, no_grade: noGrade, budget_usd: adapter.measures.cost ? Number(budget) : null,
    iteration: it,
    created_at: new Date().toISOString(),
    model,
    judge_model: judgeModel,
    router_model: routerModel,
    permission_mode: permissionMode,
    configs,
    runs_per_case: repetitions,
    also_install: alsoInstall,
  };
  const onResult = () => { meta.first_result_ms ??= Date.now() - started; };
  let cursor = 0;
  const worktrees = queue.some(item => item.testCase.delivery === 'worktree');
  let interrupted;
  await Promise.all(
    Array.from({ length: Math.min(jobs, queue.length) }, async () => {
      while (!interrupted && cursor < queue.length) {
        const { skill, testCase, repetition, caseConfigs } = queue[cursor++];
        console.log(`> ${skill.name} #${testCase.id} run ${repetition}`);
        try {
          runs.push(...(await runCase(skill, testCase, itDir, repetition, caseConfigs, onResult)));
        } catch (error) {
          // Let in-flight worktree cases finish their cleanup before the CLI exits.
          if (worktrees) {
            interrupted ??= error;
            return;
          }
          await writeBenchmark(await loadRuns(itDir), itDir, { ...meta, interrupted: true });
          throw error;
        }
      }
    }),
  );

  if (interrupted) {
    await writeBenchmark(await loadRuns(itDir), itDir, { ...meta, interrupted: true });
    throw interrupted;
  }
  meta.elapsed_ms = Date.now() - started;
  await writeBenchmark(runs, itDir, meta);
  console.log(`\nwrote ${path.relative(REPO, itDir)}/benchmark.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
