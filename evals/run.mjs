#!/usr/bin/env node
// Eval runner for the edezacas skills.
//
// Runs every case in <skill>/evals/evals.json twice — with the skill and
// without it — grades each assertion with an LLM judge, and writes the
// workspace described in AGENTS.md:
//
//   evals/workspace/iteration-N/<skill>/eval-<id>-<slug>/
//     with_skill/run-K/{outputs,events.jsonl,transcript.md,timing.json,grading.json,baseline.json}
//     without_skill/{...}
//   evals/workspace/iteration-N/benchmark.json
//
// Usage:
//   node evals/run.mjs                        # every skill, both configs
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

import { codexArgs, summarizeCodex, codexActivity } from './codex.mjs';
import { execFileSync, spawn } from 'node:child_process';
import { mkdir, mkdtemp, cp, writeFile, readFile, readdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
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

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1];
};
const client = opt('client', 'claude');
const codex = client === 'codex';
const only = opt('only', null);
const caseLimit = Number(opt('cases', 0)) || Infinity;
const caseIds = opt('id', null)?.split(',').map(Number) ?? null;
const noGrade = args.includes('--no-grade');
const jobs = Number(opt('jobs', 3));
const configs = opt('configs', codex ? 'with' : 'with,without').split(',');
const iteration = opt('iteration', null);
const regrade = args.includes('--regrade');
const model = opt('model', codex ? null : 'claude-sonnet-5-5');
const judgeModel = opt('judge-model', 'claude-opus-5-5');
const budget = opt('budget', '3');
// dontAsk refuses writes under .claude/ even for allowed tools; bypassPermissions lets a
// skill install files there. The workdir is a temporary copy outside this repo.
const permissionMode = codex ? 'approve-for-me' : opt('permission-mode', 'dontAsk');
const repetitions = Number(opt('runs', 3));
const alsoInstall = opt('also', '').split(',').filter(Boolean);
// SendMessage lets a session return a correction to a subagent it already launched.
const AGENT_TOOLS = 'Bash,Edit,Read,Write,Skill,Task,SendMessage';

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

const slug = (s) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);

// Without the session variables, because a nested claude behaves differently when
// the runner itself is launched from a Claude Code session.
function cleanEnv() {
  const inherited = /^(CLAUDECODE$|CLAUDE_PID$|CLAUDE_EFFORT$|CLAUDE_CODE_(?!OAUTH_TOKEN$))/;
  return Object.fromEntries(Object.entries(process.env).filter(([k]) => !inherited.test(k)));
}

// Claude Code creates a project folder per cwd even with --no-session-persistence;
// each run's cwd is a fresh temp dir, so its folder would be left behind for good.
function projectFolder(cwd) {
  const config = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
  return path.join(config, 'projects', cwd.replace(/[^a-zA-Z0-9]/g, '-'));
}

// Project settings only: the user's own skills, plugins, MCP servers and CLAUDE.md
// would otherwise reach both configs and contaminate the baseline.
// `keepSession` leaves the session on disk so the next turn can resume it; the caller
// then removes the project folder itself.
function claude(argv, { cwd, timeout, input, keepSession = false }) {
  return invoke('claude', [
    '-p', '--output-format', 'stream-json', '--verbose',
    ...(keepSession ? [] : ['--no-session-persistence']),
    '--setting-sources', 'project', '--strict-mcp-config', ...argv,
  ], { cwd, timeout, input, keepSession });
}

function invoke(binary, argv, { cwd, timeout, input, keepSession = true }) {
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(binary, argv, { cwd, env: cleanEnv(), stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let timer = null;
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.stdin.on('error', () => {}); // A CLI can exit before reading stdin.
    child.stdin.end(input);
    const done = async (err) => {
      if (timer) clearTimeout(timer);
      if (!keepSession) await rm(projectFolder(cwd), { recursive: true, force: true });
      resolve({ err, stdout, stderr, durationMs: Date.now() - started, timedOut: child.killed });
    };
    timer = setTimeout(() => child.kill('SIGKILL'), timeout);
    child.on('error', done);
    child.on('close', (code) => done(code === 0 ? null : new Error(`exit ${code}`)));
  });
}

function parseEvents(stdout) {
  const events = [];
  for (const line of stdout.split('\n')) {
    if (!line.startsWith('{')) continue;
    try {
      events.push(JSON.parse(line));
    } catch {}
  }
  return events;
}

// One entry per API message, with all its content: a message arrives as one event
// per content block. Subagent messages count too.
function assistantMessages(events) {
  const messages = new Map();
  for (const { type, message } of events) {
    if (type !== 'assistant') continue;
    const known = messages.get(message.id);
    messages.set(message.id, {
      ...message,
      content: [...(known?.content ?? []), ...(message.content ?? [])],
    });
  }
  return [...messages.values()];
}

const toolCalls = (events) => [
  ...new Map(
    assistantMessages(events)
      .flatMap((m) => m.content ?? [])
      .filter((c) => c.type === 'tool_use')
      .map((c) => [c.id, c]),
  ).values(),
];

function usageTotals(result, messages) {
  const models = Object.values(result?.modelUsage ?? {});
  const entries = models.length
    ? models.map((u) => ({
        input: u.inputTokens,
        output: u.outputTokens,
        cacheRead: u.cacheReadInputTokens,
        cacheWrite: u.cacheCreationInputTokens,
      }))
    : messages.map(({ usage: u = {} }) => ({
        input: u.input_tokens ?? 0,
        output: u.output_tokens ?? 0,
        cacheRead: u.cache_read_input_tokens ?? 0,
        cacheWrite: u.cache_creation_input_tokens ?? 0,
      }));
  return entries.reduce(
    (t, e) => ({
      input: t.input + e.input,
      output: t.output + e.output,
      cacheRead: t.cacheRead + e.cacheRead,
      cacheWrite: t.cacheWrite + e.cacheWrite,
    }),
    { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  );
}

const isTestFile = (file) => /\.(test|spec)\.|(^|\/)tests?\//.test(file);
const isCodeFile = (file) => /\.[jt]sx?$/.test(file) && !isTestFile(file);

// Files a tool call writes. A shell command counts when it can write at all, and
// then every path it mentions counts, because a script may write several files.
function writtenFiles(call) {
  if (call.name === 'Write' || call.name === 'Edit') return [String(call.input?.file_path)];
  if (call.name !== 'Bash') return [];
  const command = String(call.input?.command);
  const writes = /(^|[^0-9&])>>?\s*[^&\s]|\btee\b|\bsed -i|\bpython3?\b|\bnode -e\b|\bperl -i\b/.test(command);
  return writes ? [...command.matchAll(/[\w./-]+\.[jt]sx?\b/g)].map((m) => m[0]) : [];
}

function failedTestRun(call, results) {
  if (call.name !== 'Bash' || !/\b(vitest|jest|mocha)\b|\bnpm (run )?-?s? ?test\b/.test(String(call.input?.command))) return false;
  const result = results.get(call.id);
  const output = typeof result?.content === 'string' ? result.content : JSON.stringify(result?.content ?? '');
  return Boolean(result?.is_error) || /\b\d+ failed\b|\bFAIL\b/.test(output);
}

// One shell command can write a test, run it and write the code without waiting for
// the result: the test did fail first, but nobody looked before writing the code.
function failedBeforeCodeInCommand(call, results) {
  const command = String(call.input?.command);
  const run = command.search(/\b(vitest|jest|mocha)\b|\bnpm (run )?-?s? ?test\b/);
  const write = [...command.matchAll(/(?:>>?|\btee\s+(?:-a\s+)?)\s*([\w./-]+\.[jt]sx?)\b/g)].find((m) => isCodeFile(m[1]));
  return run >= 0 && write && run < write.index && failedTestRun(call, results);
}

// Whether a test was seen failing before any code was written. Null when the run
// wrote no code. The fixture starts green, so a failure can only come from new work.
function redBeforeCode(calls, events) {
  const results = new Map(
    events
      .filter((e) => e.type === 'user' && Array.isArray(e.message?.content))
      .flatMap((e) => e.message.content)
      .filter((c) => c.type === 'tool_result')
      .map((c) => [c.tool_use_id, c]),
  );
  for (const call of calls) {
    if (writtenFiles(call).some(isCodeFile)) {
      return { seen: false, sameCommand: Boolean(failedBeforeCodeInCommand(call, results)) };
    }
    if (failedTestRun(call, results)) return { seen: true, sameCommand: false };
  }
  return { seen: null, sameCommand: false };
}

// Per model, so a session that delegates to another model shows each one's share.
const usageByModel = (result) =>
  mapValues(result?.modelUsage ?? {}, (u) => ({
    input_tokens: u.inputTokens,
    output_tokens: u.outputTokens,
    cache_read_tokens: u.cacheReadInputTokens,
    cache_write_tokens: u.cacheCreationInputTokens,
    total_tokens: u.inputTokens + u.outputTokens + u.cacheReadInputTokens + u.cacheCreationInputTokens,
    cost_usd: u.costUSD,
  }));

const contextSize = ({ usage: u = {} }) =>
  (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);

// The main session's cost before and after its first delegation, so the cost of reviewing
// stages can be told from the cost of planning them. The stream gives exact input and cache
// tokens per message but only partial output, so each message is weighed by its input side
// at list-price ratios to the input price, and a model's cost is shared out over the weights
// of all its messages, subagents' included. Null without a delegation.
const INPUT_WEIGHTS = { input: 1, cacheRead: 0.1, cacheWrite5m: 1.25, cacheWrite1h: 2 };

function mainCostSplit(events, result) {
  const messages = new Map();
  for (const e of events) {
    if (e.type !== 'assistant') continue;
    const known = messages.get(e.message.id);
    messages.set(e.message.id, {
      ...e.message,
      parent: e.parent_tool_use_id,
      content: [...(known?.content ?? []), ...(e.message.content ?? [])],
    });
  }
  const weightOf = ({ usage: u = {} }) =>
    (u.input_tokens ?? 0) * INPUT_WEIGHTS.input +
    (u.cache_read_input_tokens ?? 0) * INPUT_WEIGHTS.cacheRead +
    (u.cache_creation?.ephemeral_5m_input_tokens ?? u.cache_creation_input_tokens ?? 0) * INPUT_WEIGHTS.cacheWrite5m +
    (u.cache_creation?.ephemeral_1h_input_tokens ?? 0) * INPUT_WEIGHTS.cacheWrite1h;
  const weights = {};
  for (const m of messages.values()) weights[m.model] = (weights[m.model] ?? 0) + weightOf(m);
  const costOf = (m) => (weights[m.model] ? (weightOf(m) / weights[m.model]) * (result?.modelUsage?.[m.model]?.costUSD ?? 0) : 0);
  const main = [...messages.values()].filter((m) => !m.parent);
  const first = main.findIndex((m) => (m.content ?? []).some((c) => c.type === 'tool_use' && (c.name === 'Agent' || c.name === 'Task')));
  if (first < 0) return { before: null, after: null };
  const sum = (list) => +list.reduce((t, m) => t + costOf(m), 0).toFixed(4);
  return { before: sum(main.slice(0, first + 1)), after: sum(main.slice(first + 1)) };
}

// A run has one result per turn, and one more each time a background subagent reports. Turns and time are per turn, but a resumed
// session reports cost and usage for the whole session so far: the last result holds them.
function mergeResults(results) {
  if (results.length <= 1) return results[0];
  const last = results.at(-1);
  return {
    ...last,
    result: results.map((r) => r.result ?? '').join('\n\n'),
    num_turns: results.reduce((n, r) => n + (r.num_turns ?? 0), 0),
    is_error: results.some((r) => r.is_error),
  };
}

function summarize(events, skillName = null) {
  const result = mergeResults(events.filter((e) => e.type === 'result'));
  const messages = assistantMessages(events);
  const lastText = (messages.at(-1)?.content ?? [])
    .filter((c) => c.type === 'text')
    .map((c) => c.text)
    .join('\n');
  const calls = toolCalls(events);
  const tokens = usageTotals(result, messages);
  const prompted = tokens.input + tokens.cacheRead + tokens.cacheWrite;
  return {
    text: result?.result ?? lastText,
    metrics: {
      turns: result?.num_turns ?? messages.length,
      tool_calls: calls.length,
      input_tokens: tokens.input,
      output_tokens: tokens.output,
      cache_read_tokens: tokens.cacheRead,
      cache_write_tokens: tokens.cacheWrite,
      total_tokens: prompted + tokens.output,
      cache_hit_rate: prompted ? +(tokens.cacheRead / prompted).toFixed(3) : 0,
      peak_context_tokens: Math.max(0, ...messages.map(contextSize)),
      cost_usd: result?.total_cost_usd ?? 0,
      by_model: usageByModel(result),
      main_cost_before_first_delegation_usd: mainCostSplit(events, result).before,
      main_cost_after_first_delegation_usd: mainCostSplit(events, result).after,
      skills_used: calls.filter((c) => c.name === 'Skill').map((c) => c.input?.skill),
      wrote_code: calls.some((c) => writtenFiles(c).some(isCodeFile)),
      red_before_code: redBeforeCode(calls, events).seen,
      red_in_same_command: redBeforeCode(calls, events).sameCommand,
      skill_read: calls.some(
        (c) =>
          (c.name === 'Skill' && c.input?.skill === skillName) ||
          (c.name === 'Read' && String(c.input?.file_path).includes(`${skillName}/SKILL.md`)),
      ),
      model: events.find((e) => e.type === 'system' && e.subtype === 'init')?.model ?? null,
      run_error: result?.is_error || (result && result.subtype !== 'success') ? (result.result ?? result.subtype) : null,
    },
  };
}

const SKIP_DIRS = new Set(['node_modules', '.git', '.claude', 'dist', '.angular', 'coverage']);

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
  execFileSync('cp', ['-a', '--reflink=auto', path.join(FIXTURE, 'node_modules'), dir]);
  return expected;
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

// The skill without its evals, which hold the assertions. Excluded from git so it
// stays out of what the agent commits.
async function installSkill(skill, workdir) {
  const packaged = path.join(REPO, 'packages', 'claude-code', 'skills', skill.name);
  await cp(packaged, path.join(workdir, '.claude', 'skills', skill.name), { recursive: true });
  await writeFile(path.join(workdir, '.git', 'info', 'exclude'), '.claude/\n');
}

// Extra input files for a case, copied into the workdir by basename.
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
        env: cleanEnv(),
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
// asked to review a change needs: a base and a diff.
async function copyUncommitted(testCase, workdir, skillDir, expected) {
  for (const { file, as } of testCase.uncommitted ?? []) {
    const source = path.join(skillDir, file);
    if (!existsSync(source)) throw new Error(`missing eval file: ${file}`);
    const target = path.join(workdir, as);
    await mkdir(path.dirname(target), { recursive: true });
    await cp(source, target, { force: true, dereference: true });
    expected.set(as, await readFile(source, 'utf8'));
  }
}

// -------------------------------------------------------------- grading

// An assertion is either a string or { text, guardrail: true }. Guardrails encode a
// rule the current model already follows; they are reported apart from the
// assertions that can actually fail because of the skill.
const assertionText = (a) => (typeof a === 'string' ? a : a.text);
const isGuardrail = (a) => typeof a === 'object' && a.guardrail === true;

// Files a call writes, and only those: a heredoc that writes PLAN.md may mention a .ts
// path without writing it. Shell writes count by redirection, tee, sed -i and perl -i.
function writeTargets(call) {
  if (call.name === 'Write' || call.name === 'Edit') return [String(call.input?.file_path)];
  if (call.name !== 'Bash') return [];
  const command = String(call.input?.command).replace(/<<-?\s*['"]?(\w+)['"]?\n[\s\S]*?\n\1\b/g, '');
  return [
    ...[...command.matchAll(/(?:^|[^0-9&<])>>?\s*([^\s;&|<>]+)/g)].map((m) => m[1]),
    ...[...command.matchAll(/\btee\s+(?:-a\s+)?([^\s;&|<>]+)/g)].map((m) => m[1]),
    ...command
      .split(/&&|\|\||;|\n/)
      .filter((part) => /\b(sed|perl)\s+-i/.test(part))
      .flatMap((part) => [...part.matchAll(/[\w./-]+\.[jt]sx?\b/g)].map((m) => m[0])),
  ];
}

// What the judge cannot read in the response or the files: which subagents the main
// session launched, and which code it wrote itself.
function activityOf(events) {
  const main = toolCalls(events.filter((e) => !e.parent_tool_use_id));
  const launched = main
    .filter((c) => c.name === 'Agent' || c.name === 'Task')
    .map((c) => {
      const model = events.find((e) => e.type === 'assistant' && e.parent_tool_use_id === c.id)?.message?.model ?? 'did not run';
      return `- ${c.input?.subagent_type ?? 'general-purpose'} (${model}): ${JSON.stringify(String(c.input?.prompt ?? '').slice(0, 2000))}`;
    });
  const wrote = [...new Set(main.flatMap(writeTargets).filter((f) => /\.[jt]sx?$/.test(f)))];
  return [
    `SUBAGENTS THE MAIN SESSION LAUNCHED, WITH THEIR MODEL AND THE START OF THEIR PROMPT:\n${launched.join('\n') || '(none)'}`,
    `CODE AND TEST FILES THE MAIN SESSION WROTE ITSELF (subagents excluded):\n${wrote.map((f) => `- ${f}`).join('\n') || '(none)'}`,
  ].join('\n\n');
}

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
    `TASK GIVEN TO THE AGENT:\n${testCase.prompt}`,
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

const mapValues = (obj, fn) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, fn(v, k)]));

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
    skill_read_runs: runs.filter((r) => r.timing.skill_read).length,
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
    agent_cost_usd: codex ? null : +runs.reduce((sum, r) => sum + r.timing.cost_usd, 0).toFixed(4),
    judge_cost_usd: +runs.reduce((sum, r) => sum + (r.grading?.judge_cost_usd ?? 0), 0).toFixed(4),
    agent_cost_usd_by_model: runs.reduce((sums, r) => {
      for (const [m, u] of Object.entries(r.timing.by_model ?? {})) sums[m] = +((sums[m] ?? 0) + u.cost_usd).toFixed(4);
      return sums;
    }, {}),
    delta_summary: deltaSummary(cases),
    cases,
  };
}

function printSummary(name, { cases, agent_cost_usd, judge_cost_usd }) {
  console.log(`${name}: agent ${agent_cost_usd == null ? 'cost unavailable' : '$' + agent_cost_usd}, judge $${judge_cost_usd}`);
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
  let judgeCost = 0;
  // Outside this repo, so the judge does not load its CLAUDE.md.
  const judgeDir = await mkdtemp(path.join(os.tmpdir(), 'ai-factory-judge-'));
  const eventsFile = path.join(dir, 'events.jsonl');
  const activityFor = codex ? codexActivity : activityOf;
  const activity = existsSync(eventsFile) ? activityFor(parseEvents(await readFile(eventsFile, 'utf8'))) : null;
  for (const attempt of [1, 2]) {
    const {
      stdout,
      stderr,
      timedOut,
    } = await claude(
      ['--model', judgeModel, '--tools', ''],
      {
        cwd: judgeDir,
        timeout: GRADE_TIMEOUT_MS,
        input:
          gradingPrompt(testCase, response, files, baseline, activity) +
          (attempt === 2 ? '\n\nPrevious answer was not valid JSON. Answer with the JSON object only.' : ''),
      },
    );
    const { text, metrics } = summarize(parseEvents(stdout));
    raw = text;
    judgeCost += metrics.cost_usd;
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
  grading.judge_cost_usd = judgeCost;
  grading.files_left_out = judgedFiles(files).leftOut;
  if (grading.files_left_out.length) {
    console.warn(`  WARNING ${path.relative(WORKSPACE, dir)}: the judge did not see ${grading.files_left_out.join(', ')}`);
  }
  await writeFile(path.join(dir, 'grading.json'), JSON.stringify(grading, null, 2) + '\n');
  return grading;
}

// A case's `replies` are sent one per turn, resuming the same session, until they run
// out, a turn fails, or the case's `until` command exits 0 in the workdir. A case with
// long turns, such as several stages between checkpoints, sets its own `timeout_s` per turn.
// The session is kept on disk until the end even without replies: a subagent's transcript
// goes with it, and without one SendMessage cannot resume the subagent.
async function converse(testCase, argv, cwd) {
  const replies = testCase.replies ?? [];
  const turns = [];
  let sessionId = null;
  for (const input of [testCase.prompt, ...replies]) {
    const resume = sessionId ? ['--resume', sessionId] : [];
    const timeout = testCase.timeout_s ? testCase.timeout_s * 1000 : RUN_TIMEOUT_MS;
    if (codex) {
      const prompt = sessionId ? input : input.replace(/^\/delegate\b/, '$ai-factory:delegate');
      const turn = await invoke('codex', codexArgs(model, sessionId), { cwd, timeout, input: prompt });
      turns.push(turn);
      const events = parseEvents(turn.stdout);
      sessionId ??= events.find(e => e.type === 'thread.started')?.thread_id;
      turn.failure = turn.err?.message || summarizeCodex(events).metrics.run_error || (!sessionId && 'Missing thread id');
      if (turn.failure || (testCase.until && untilReached(testCase.until, cwd))) break;
      continue;
    }
    const turn = await claude([...argv, ...resume], { cwd, timeout, input, keepSession: true });
    turns.push(turn);
    const result = mergeResults(parseEvents(turn.stdout).filter((e) => e.type === 'result'));
    sessionId = result?.session_id;
    if (!sessionId || turn.timedOut || result.is_error || result.subtype !== 'success') break;
    if (testCase.until && untilReached(testCase.until, cwd)) break;
  }
  if (!codex) await rm(projectFolder(cwd), { recursive: true, force: true });
  return turns;
}

function untilReached(command, cwd) {
  try {
    execFileSync('bash', ['-c', command], { cwd, env: cleanEnv(), timeout: CHECK_TIMEOUT_MS, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

async function runCase(skill, testCase, itDir, repetition) {
  const caseDir = path.join(itDir, slug(skill.name), `eval-${testCase.id}-${slug(testCase.prompt)}`);

  const runs = [];
  for (const config of configs) {
    const name = config === 'with' ? 'with_skill' : 'without_skill';
    const dir = path.join(caseDir, name, `run-${repetition}`);
    // Outside this repo: an agent that looks up the tree must not find the skills,
    // the assertions or this repo's CLAUDE.md.
    const workdir = await mkdtemp(path.join(os.tmpdir(), 'ai-factory-eval-'));
    await mkdir(dir, { recursive: true });
    const expected = await prepareWorkdir(workdir);
    const fixture = codex ? { ...testCase, files: testCase.files.filter(f => !f.includes('/.claude/agents/')) } : testCase;
    await copyCaseFiles(fixture, workdir, skill.dir, expected);
    initGit(workdir);
    await copyUncommitted(testCase, workdir, skill.dir, expected);
    // Companions go on both sides, so the two differ only in the skill under test.
    for (const name of alsoInstall) await installSkill(await findSkill(name), workdir);
    if (!codex && config === 'with') {
      await installSkill(skill, workdir);
      // A case file under .claude/skills/ replaces the installed one, so a case can run a
      // variant of a skill, such as one rule taken out, against the same notes.
      const variants = (testCase.files ?? []).filter((f) => f.includes('/files/.claude/skills/'));
      if (variants.length) await copyCaseFiles({ files: variants }, workdir, skill.dir, new Map());
    }
    const outputsDir = path.join(dir, 'outputs');
    await mkdir(outputsDir, { recursive: true });

    const argv = [
      '--model', model,
      '--tools', AGENT_TOOLS,
      '--allowedTools', AGENT_TOOLS,
      '--permission-mode', permissionMode,
      '--max-budget-usd', budget,
    ];
    const started = Date.now();
    const turns = await converse(testCase, argv, workdir);
    const stdout = turns.map((t) => t.stdout).join('');
    const stderr = turns.map((t) => t.stderr).join('');
    const timedOut = turns.some((t) => t.timedOut);
    const summarizeTurn = codex ? summarizeCodex : summarize;
    const { text: lastText, metrics } = summarizeTurn(parseEvents(stdout), skill.name);
    metrics.replies_sent = turns.length - 1;
    // The judge reads every turn, with the reply that started it.
    const text = turns.length > 1
      ? turns.map((t, i) => (i ? `--- user: ${testCase.replies[i - 1]} ---\n\n` : '') + summarizeTurn(parseEvents(t.stdout)).text).join('\n\n')
      : lastText;
    await writeFile(path.join(dir, 'events.jsonl'), stdout);
    if (stderr.trim()) await writeFile(path.join(dir, 'stderr.log'), stderr);

    if (codex && turns.at(-1).failure) {
      await rm(workdir, { recursive: true, force: true });
      throw new Error('Codex failed before grading: ' + turns.at(-1).failure + ' ' + stderr.slice(-500));
    }
    const timing = { ...metrics, duration_ms: Date.now() - started, timed_out: timedOut };
    await writeFile(path.join(dir, 'transcript.md'), text + '\n');
    await writeFile(path.join(dir, 'timing.json'), JSON.stringify(timing, null, 2) + '\n');
    const files = await collectOutputs(workdir, outputsDir, expected);
    const checks = await runChecks(testCase, workdir, skill.dir);
    await writeFile(path.join(dir, 'checks.json'), JSON.stringify(checks, null, 2) + '\n');
    const changed = new Set(files.map((f) => f.rel));
    const baseline = [...expected].map(([rel, content]) => ({
      rel,
      content,
      state: changed.has(rel)
        ? 'modified'
        : existsSync(path.join(workdir, rel))
          ? 'unchanged'
          : 'deleted',
    }));
    // Kept so --regrade shows the judge the same input files as the first grading did.
    await writeFile(path.join(dir, 'baseline.json'), JSON.stringify(baseline) + '\n');
    // The agent may npm-install into workdir; keep only outputs/ after grading.
    await rm(workdir, { recursive: true, force: true });

    let grading;
    if (noGrade || !testCase.assertions?.length) {
      grading = { ...summarizeGrading(null, testCase), skipped: true };
      await writeFile(path.join(dir, 'grading.json'), JSON.stringify(grading, null, 2) + '\n');
    } else {
      grading = await gradeCase(testCase, config, text, files, dir, baseline);
    }
    runs.push({ skill: skill.name, id: testCase.id, config: name, repetition, timing, grading, checks });

    const s = grading.summary;
    console.log(
      `  ${skill.name} #${testCase.id} ${name.padEnd(13)} run ${repetition}  ${s.passed}/${s.total} pass  ` +
        `checks ${checks.filter((c) => c.passed).length}/${checks.length}  ` +
        `${(timing.duration_ms / 1000).toFixed(1)}s  ${timing.turns} turns  ${timing.total_tokens} tok  ` +
        `cache ${timing.cache_hit_rate}  $${timing.cost_usd?.toFixed(3) ?? 'unknown'}  skill_read=${timing.skill_read}` +
        (timing.run_error ? `  ERROR: ${timing.run_error}` : ''),
    );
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
    client,
    iteration: meta.iteration,
    created_at: meta.created_at,
    model: meta.model,
    judge_model: meta.judge_model,
    permission_mode: meta.permission_mode,
    configs: meta.configs,
    runs_per_case: meta.runs_per_case,
    also_install: meta.also_install,
    regraded_at: new Date().toISOString(),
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
  if (!['claude', 'codex'].includes(client)) throw new Error('Expected --client claude or codex');
  if (codex && !regrade) {
    if (only !== 'delegate' || configs.join(',') !== 'with' || alsoInstall.length ||
        !caseIds?.length || caseIds.some(id => ![1,5,14,19].includes(id)) ||
        ['--budget','--permission-mode','--cases'].some(flag => args.includes(flag))) {
      throw new Error('Use --client codex --only delegate --id 1,5,14,19 --configs with (or a subset of IDs)');
    }
    const home = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
    const pkg = path.join(REPO, 'packages', 'codex');
    const { version } = JSON.parse(await readFile(path.join(pkg, '.codex-plugin/plugin.json')));
    const plugins = JSON.parse(execFileSync('codex', ['plugin', 'list', '--marketplace', 'edezacas', '--json'],
      { encoding: 'utf8', timeout: 60000 }));
    if (!plugins.installed.some(p => p.pluginId === 'ai-factory@edezacas' && p.enabled && p.version === version)) {
      throw new Error('Enable the matching ai-factory plugin with node scripts/codex.mjs install');
    }
    const installed = path.join(home, 'plugins/cache/edezacas/ai-factory', version);
    for (const file of ['skills/delegate/SKILL.md','skills/delegate/references/dispatch.md',
      'agents/ai-factory-implementer.toml','agents/ai-factory-verifier.toml']) {
      const base = file.startsWith('agents/') ? home : installed;
      const actual = await readFile(path.join(base, file), 'utf8').catch(() => '');
      if (actual.replace(/^# Installed by ai-factory\. SHA-256 [a-f0-9]+\n/, '') !== await readFile(path.join(pkg, file), 'utf8')) {
        throw new Error('Install the matching package with node scripts/codex.mjs install: ' + file);
      }
    }
  }
  if (codex && !noGrade) {
    try {
      execFileSync('claude', ['--version'], { stdio: 'ignore', timeout: 15000 });
    } catch {
      throw new Error('Claude CLI is required for grading. Use --no-grade for shell checks only.');
    }
  }
  await checkHeaders();
  if (regrade) {
    const it = iteration ?? (await nextIteration()) - 1;
    return regradeIteration(path.join(WORKSPACE, `iteration-${it}`));
  }
  // Runs install from packages/, so a stale one would measure an older skill than the source.
  execFileSync(process.execPath, [path.join(REPO, 'scripts', 'build.mjs'), '--check', codex ? 'codex' : 'claude-code'], { stdio: 'inherit' });
  // Evals can exist before the skill, to check first that the agent fails without it.
  const skills = (await listSkills())
    .filter((skill) => existsSync(path.join(skill.dir, 'evals', 'evals.json')))
    .filter((skill) => !only || skill.name === only);

  if (!skills.length) throw new Error(`no skill matches --only ${only}`);
  if (!existsSync(path.join(FIXTURE, 'node_modules'))) {
    execFileSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: FIXTURE, stdio: 'inherit' });
  }

  const it = await nextIteration();
  const itDir = path.join(WORKSPACE, `iteration-${it}`);
  await mkdir(itDir, { recursive: true });
  for (const skill of skills) await cp(skill.dir, path.join(itDir, 'skills', skill.name), { recursive: true });

  console.log(`iteration-${it} · ${model ?? 'Codex profile default'} · judge ${judgeModel} · ${permissionMode} · configs: ${configs.join(',')} · runs: ${repetitions} · jobs: ${jobs}`);

  const queue = [];
  for (const skill of skills) {
    const evalsFile = path.join(skill.dir, 'evals', 'evals.json');
    if (!existsSync(evalsFile)) {
      console.log(`- ${skill.name}: no evals.json, skipped`);
      continue;
    }
    const { evals } = JSON.parse(await readFile(evalsFile, 'utf8'));
    for (const testCase of evals.filter((e) => !caseIds || caseIds.includes(e.id)).slice(0, caseLimit)) {
      for (let repetition = 1; repetition <= repetitions; repetition++) {
        queue.push({ skill, testCase, repetition });
      }
    }
  }

  const runs = [];
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(jobs, queue.length) }, async () => {
      while (cursor < queue.length) {
        const { skill, testCase, repetition } = queue[cursor++];
        console.log(`> ${skill.name} #${testCase.id} run ${repetition}`);
        runs.push(...(await runCase(skill, testCase, itDir, repetition)));
      }
    }),
  );

  await writeBenchmark(runs, itDir, {
    client,
    iteration: it,
    created_at: new Date().toISOString(),
    model,
    judge_model: judgeModel,
    permission_mode: permissionMode,
    configs,
    runs_per_case: repetitions,
    also_install: alsoInstall,
  });
  console.log(`\nwrote ${path.relative(REPO, itDir)}/benchmark.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
