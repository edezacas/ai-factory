// Eval adapter for Claude Code: runs `claude -p`, reads its stream-json events and
// grades with a claude judge. The runner calls only the default export.
import { cp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { formatActivity, invoke, mapValues, parseEvents, shellWriteTargets } from '../lib.mjs';

const REPO = path.resolve(import.meta.dirname, '..', '..');
// SendMessage lets a session return a correction to a subagent it already launched.
const AGENT_TOOLS = 'Bash,Edit,Read,Write,Skill,Task,SendMessage';
// Agents run on the user's machine, where these also stop processes of other projects.
const DENIED_TOOLS = 'Bash(pkill:*),Bash(killall:*)';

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
async function claude(argv, { cwd, timeout, input, keepSession = false }) {
  const result = await invoke('claude', [
    '-p', '--output-format', 'stream-json', '--verbose',
    ...(keepSession ? [] : ['--no-session-persistence']),
    '--setting-sources', 'project', '--strict-mcp-config', ...argv,
  ], { cwd, timeout, input });
  if (!keepSession) await rm(projectFolder(cwd), { recursive: true, force: true });
  return result;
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

// Files a call writes, and only those.
function writeTargets(call) {
  if (call.name === 'Write' || call.name === 'Edit') return [String(call.input?.file_path)];
  return call.name === 'Bash' ? shellWriteTargets(call.input?.command) : [];
}

// Subagents come from Agent and Task calls. A model is known once the subagent has sent a message.
function activityOf(events) {
  const main = toolCalls(events.filter((e) => !e.parent_tool_use_id));
  return formatActivity({
    subagents: main
      .filter((c) => c.name === 'Agent' || c.name === 'Task')
      .map((c) => ({
        role: c.input?.subagent_type,
        model: events.find((e) => e.type === 'assistant' && e.parent_tool_use_id === c.id)?.message?.model,
        prompt: String(c.input?.prompt ?? ''),
      })),
    mainWrote: main.flatMap(writeTargets),
  });
}

// From the package, so the skill comes without its evals, which hold the assertions.
// Excluded from git so it stays out of what the agent commits.
async function install(from, to, workdir) {
  await cp(path.join(REPO, 'packages', 'claude-code', from), path.join(workdir, '.claude', to), { recursive: true });
  await writeFile(path.join(workdir, '.git', 'info', 'exclude'), '.claude/\n');
}

export { summarize, activityOf };

function observe({ events, cwd }) {
  const main = toolCalls(events.filter(e => !e.parent_tool_use_id));
  const launches = main.filter(c => ['Agent', 'Task'].includes(c.name))
    .map(c => ({ call: c.id, role: c.input?.subagent_type, prompt: c.input?.prompt ?? null }));
  const messages = main.filter(c => c.name === 'SendMessage')
    .map(c => ({ target: c.input?.to, message: c.input?.message ?? null }));
  const successful = new Set(events.filter(e => e.type === 'user' && Array.isArray(e.message?.content))
    .flatMap(e => e.message.content).filter(c => c.type === 'tool_result' && !c.is_error).map(c => c.tool_use_id));
  const edits = [];
  const actors = new Map();
  for (const { type, message, parent_tool_use_id: call } of events) {
    if (type !== 'assistant') continue;
    actors.set(message.id, { call, model: message.model, usage: message.usage ?? null });
    for (const c of message.content ?? []) {
      if (!['Edit', 'Write'].includes(c.name) || !successful.has(c.id)) continue;
      const file = c.input.file_path;
      edits.push({ path: path.isAbsolute(file) ? path.relative(cwd, file) : file, worker: call ? null : 'main', call });
    }
  }
  const result = events.findLast(e => e.type === 'result');
  const delegated = launches.length ? true : actors.size && result?.subtype === 'success' ? false : null;
  const unknown = ['A parent tool call identifies a launch, not a persistent worker across turns.'];
  if (delegated === null) unknown.push('No complete assistant trace.');
  return {
    actors: { delegated, launches, messages, edits, unknown },
    usage: { cumulative: result?.modelUsage ?? null, cost_usd: result?.total_cost_usd ?? null, actors: [...actors.values()] },
  };
}

export default {
  observe,
  name: 'claude',
  package: 'claude-code',
  defaults: { model: 'claude-sonnet-5-5', judgeModel: 'claude-opus-5-5', routerModel: 'claude-haiku-5-5', configs: 'with,without', permissionMode: 'dontAsk' },
  suiteDefaults: skill => ({
    delegate: { model: 'claude-opus-5-5', also: 'ask-me,tdd,code-design,write-why,review-change' },
    // One invocation holds the coordinator, every worker and the verifier.
    'hands-off': { budget: '10' },
  })[skill] ?? {},
  // What the runs of this client can report.
  measures: { cost: true, skillRead: true },
  installDirs: ['.claude'],
  skillsDir: '.claude/skills',

  invocation: (skill, text) => `/${skill}${text ? ' ' + text : ''}`,

  supports: (testCase, config) => (testCase.invoke === 'hands-off' || testCase.delivery) && config !== 'with'
    ? 'requires the skill' : null,

  preflight({ args, suite, only, dryRun }) {
    if (((suite && only === 'delegate') || only === 'hands-off') && !args.includes('--permission-mode')) {
      const note = `For Claude ${only} runs, explicitly select --permission-mode bypassPermissions in an isolated environment or choose a more restrictive mode.`;
      if (!dryRun) throw new Error(note);
      console.warn(note);
    }
  },

  // Companions and agents go on both sides, so the two differ only in the skill under test.
  async prepare(workdir, { skill, config, also, testCase }) {
    for (const companion of also) await install(`skills/${companion.name}`, `skills/${companion.name}`, workdir);
    for (const agent of testCase.agents ?? []) await install(`agents/${agent}.md`, `agents/${agent}.md`, workdir);
    if (config === 'with') await install(`skills/${skill.name}`, `skills/${skill.name}`, workdir);
  },

  // The session is kept on disk until finish(): a subagent's transcript goes with it,
  // and without one SendMessage cannot resume the subagent.
  async turn({ cwd, input, session, timeout, model, permissionMode, budget, siblings }) {
    const turn = await claude([
      '--model', model,
      '--tools', AGENT_TOOLS,
      '--allowedTools', AGENT_TOOLS,
      '--disallowedTools', DENIED_TOOLS,
      '--permission-mode', permissionMode,
      '--max-budget-usd', budget,
      ...(siblings ? ['--add-dir', siblings] : []),
      ...(session ? ['--resume', session] : []),
    ], { cwd, timeout, input, keepSession: true });
    const result = mergeResults(parseEvents(turn.stdout).filter((e) => e.type === 'result'));
    const failure = !result?.session_id ? 'Missing session id'
      : turn.timedOut ? 'Timed out'
      : result.is_error || result.subtype !== 'success' ? (result.result ?? result.subtype)
      : null;
    return { ...turn, session: result?.session_id ?? null, failure };
  },

  async finish(cwd) {
    await rm(projectFolder(cwd), { recursive: true, force: true });
  },

  summarize,

  async afterRun() {},

  async activity(events) {
    return events ? activityOf(events) : null;
  },

  // Outside any repo (the caller's cwd) and with no tools, so the judge only reads.
  async judge({ prompt, model, cwd, timeout }) {
    const { stdout, stderr, timedOut } = await claude(['--model', model, '--tools', ''], { cwd, timeout, input: prompt });
    const { text, metrics } = summarize(parseEvents(stdout));
    return { text, cost: metrics.cost_usd, total_tokens: metrics.total_tokens || null, stderr, timedOut };
  },
};
