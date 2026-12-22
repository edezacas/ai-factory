// Eval adapter for Codex CLI: runs the installed ai-factory plugin through `codex exec`
// and reads its JSONL events and local session records. The runner calls only the
// default export.
import { execFileSync } from 'node:child_process';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { formatActivity, invoke, parseEvents, shellWriteTargets } from '../lib.mjs';

const REPO = path.resolve(import.meta.dirname, '..', '..');
const codexHome = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');

// A job worktree is a sibling of the workdir and installs its own dependencies.
export function codexArgs(model, thread, siblings) {
  return ['exec', '--approve-for-me', '--json',
    ...(siblings ? ['--add-dir', siblings, '-c', 'sandbox_workspace_write.network_access=true'] : []), ...(model ? ['--model', model] : []),
    ...(thread ? ['resume', thread] : []), '-'];
}

function items(events) {
  return events.filter(e => e.type === 'item.completed').map(e => e.item);
}

// Paths in the records are absolute, inside the run's temporary workdir.
const relative = (file) => String(file).replace(/^.*?\/ai-factory-eval-[^/]+\//, '');
const shellText = (command) => (Array.isArray(command) ? command.at(-1) : command);
const ENCRYPTED = 'Codex stores the prompts and messages the main session sends to subagents encrypted, so their content is unknown. A subagent\'s first command shows what it read first.';

const message = text => text == null || text === '[encrypted]' ? null : text;

function roleOf(type, text) {
  if (type != null && type !== 'default') return type;
  return text?.match(/\bagents\/(ai-factory-(?:implementer|verifier))\.toml\b/)?.[1] ?? type;
}

function launches(parent, evidence) {
  const subagents = [];
  for (const r of parent) {
    if (r.tool === 'spawn_agent') subagents.push({ task: r.task_name, type: r.agent_type, prompt: message(r.message) });
    if (r.kind === 'started') {
      const spawned = subagents.find(s => !s.child && r.childPath?.endsWith('/' + s.task)) ?? subagents.find(s => !s.child);
      if (spawned) Object.assign(spawned, { child: r.child, model: r.model });
    }
  }
  for (const s of subagents) {
    s.firstCommand = shellText(evidence.find(r => r.id === s.child && r.command)?.command);
    // Codex can encrypt the spawn message. The first command may still show the role file.
    s.role = roleOf(s.type, s.prompt ?? s.firstCommand);
  }
  return subagents;
}

// The activity in the common shape, from the native records codexEvidence() saved. Without
// them only the main thread's events are left, and subagent activity is unknown.
export function codexActivityOf(evidence, events = []) {
  if (!evidence?.length) {
    const done = items(events);
    return formatActivity({
      subagents: done.filter(i => i.type === 'collab_tool_call' && i.tool === 'spawn_agent')
        .map(i => ({ role: roleOf(i.agent_type, i.prompt), model: null, prompt: i.prompt ?? null })),
      mainWrote: done.filter(i => i.type === 'file_change').flatMap(i => i.changes.map(c => relative(c.path))),
      unknown: ['The local session records were not found, so what each subagent did is unknown.'],
    });
  }
  const parent = evidence.filter(r => r.actor === 'parent');
  const subagents = launches(parent, evidence);
  for (const s of subagents) {
    const own = evidence.filter(r => r.id === s.child);
    s.wrote = [
      ...own.filter(r => r.changes).flatMap(r => Object.keys(r.changes).map(relative)),
      ...own.filter(r => r.command).flatMap(r => shellWriteTargets(shellText(r.command))),
    ];
  }
  const followups = parent.filter(r => r.tool === 'followup_task' || r.tool === 'send_message')
    .map(r => ({ to: r.target, message: message(r.message) }));
  const encrypted = [...subagents.map(s => s.prompt), ...followups.map(f => f.message)].some(m => m === null);
  return formatActivity({
    subagents,
    mainWrote: [
      ...parent.filter(r => r.changes).flatMap(r => Object.keys(r.changes).map(relative)),
      ...parent.filter(r => r.command).flatMap(r => shellWriteTargets(shellText(r.command))),
    ],
    followups,
    unknown: encrypted ? [ENCRYPTED] : [],
  });
}

export function summarizeCodex(events) {
  const turns = events.filter(e => e.type === 'turn.completed');
  // Codex exec resume reports cumulative thread usage.
  const usage = key => turns.at(-1)?.usage?.[key] ?? 0;
  const input = usage('input_tokens');
  const output = usage('output_tokens');
  const cached = usage('cached_input_tokens');
  const completed = items(events);
  const messages = completed.filter(i => i.type === 'agent_message').map(i => i.text);
  return {
    finalMessage: messages.at(-1) ?? '',
    text: messages.join('\n\n'),
    metrics: {
      client: 'codex', turns: turns.length, cost_usd: null, skill_read: null,
      tool_calls: completed.filter(i => !['agent_message','reasoning','todo_list'].includes(i.type)).length,
      input_tokens: input - cached, cache_read_tokens: cached, output_tokens: output,
      total_tokens: input + output, cache_hit_rate: input ? cached / input : null,
      run_error: events.find(e => e.type === 'turn.failed')?.error?.message ??
        (!turns.length ? 'Missing turn.completed' : null),
    },
  };
}

export function codexThread(events, expected) {
  const starts = events.filter(e => e.type === 'thread.started');
  const id = starts[0]?.thread_id;
  return starts.length === 1 && (!expected || expected === id) ? id : null;
}

// exec --json can omit native role names and child edits. Only extract tool
// evidence from the exact rollout and its direct children in this fixture.
export async function codexEvidence(home, cwd, thread) {
  if (!thread) return [];
  const root = path.join(home, 'sessions');
  const files = await readdir(root, { recursive: true }).catch(() => []);
  const evidence = [];
  const children = new Set();
  try {
    await collect(thread);
    for (const id of children) await collect(id);
  } catch (error) {
    // A rollout can still be flushing or disappear while a turn is ending.
    if (error instanceof SyntaxError || error.code === 'ENOENT') return [];
    throw error;
  }
  const roles = new Map(launches(evidence.filter(r => r.actor === 'parent'), evidence)
    .filter(s => s.child && s.role !== s.type).map(s => [s.child, s.role]));
  for (const row of evidence) {
    if (roles.has(row.id)) row.actor = roles.get(row.id);
  }
  return evidence.filter(r => !('report' in r) || r.actor === 'ai-factory-verifier')
    .sort((a,b) => a.timestamp.localeCompare(b.timestamp));

  async function collect(id) {
    const file = files.find(f => f.endsWith('-' + id + '.jsonl'));
    if (!file) return;
    const rows = (await readFile(path.join(root, file), 'utf8')).trim().split('\n').map(JSON.parse);
    const meta = rows[0].payload;
    const spawn = meta.source?.subagent?.thread_spawn;
    if (meta.id !== id || meta.cwd !== cwd || (id !== thread && spawn?.parent_thread_id !== thread)) return;
    const actor = id === thread ? 'parent' : meta.agent_role ?? 'unknown child';
    for (const {timestamp, payload: p} of rows) {
      const add = data => evidence.push({timestamp, id, actor, path: spawn?.agent_path, ...data});
      if (p.type === 'token_count' && p.info) add({ usage: p.info });
      if (id === thread && p.type === 'task_started') add({turn: p.turn_id});
      if (id !== thread && p.type === 'task_complete') add({report: p.last_agent_message});
      if (p.type === 'function_call' && p.namespace === 'collaboration') {
        const {message, task_name, target, agent_type, fork_turns} = JSON.parse(p.arguments);
        add({tool: p.name, task_name, target, agent_type, fork_turns,
          message: message?.startsWith('gAAAA') ? '[encrypted]' : message});
      }
      if (p.type !== 'item_completed') continue;
      const i = p.item;
      if (i.type === 'SubAgentActivity' && id === thread) {
        children.add(i.agent_thread_id);
        add({kind: i.kind, child: i.agent_thread_id, childPath: i.agent_path, model: i.model});
      }
      if (i.type === 'FileChange') add({changes: i.changes, status: i.status});
      if (i.type === 'CommandExecution') add({command: i.command, exit: i.exit_code});
    }
  }
}

// The native file grows across resumes. Never attribute old edits to a later reply.
function observe({ events, rows, number }) {
  const starts = rows.filter(r => r.turn);
  const known = starts.length === number;
  const current = known ? rows.slice(rows.lastIndexOf(starts.at(-1))) : [];
  const parent = current.filter(r => r.actor === 'parent');
  const unknown = known ? [] : ['Native records missing or turn boundaries do not match.'];
  const spawned = launches(parent, current);
  const launchesSeen = spawned.map(s => ({ worker: s.child ?? null, role: s.role, prompt: s.prompt,
    firstCommand: s.firstCommand ?? null, model: s.model }));
  for (const r of parent.filter(r => r.kind === 'started')) {
    if (!launchesSeen.some(s => s.worker === r.child)) launchesSeen.push({ worker: r.child, model: r.model, prompt: null });
    if (!rows.some(row => row.id === r.child)) unknown.push('No activity recorded for worker ' + r.child);
  }
  const messages = parent.filter(r => ['followup_task', 'send_message'].includes(r.tool))
    .map(r => ({ target: r.target, message: message(r.message) }));
  for (const item of items(events).filter(i => i.type === 'collab_tool_call')) {
    if (item.tool === 'spawn_agent' && !known) {
      launchesSeen.push({ worker: item.receiver_thread_ids?.[0] ?? null, role: item.agent_type, prompt: message(item.prompt) });
    }
  }
  if (launchesSeen.some(s => s.prompt == null) || messages.some(m => m.message == null)) unknown.push(ENCRYPTED);
  const edits = current.filter(r => r.changes && r.status === 'completed')
    .flatMap(r => Object.keys(r.changes).map(file => ({ path: relative(file), worker: r.actor === 'parent' ? 'main' : r.id })));
  const delegated = launchesSeen.length ? true : known && events.some(e => e.type === 'turn.completed') ? false : null;
  return {
    actors: { delegated, launches: launchesSeen, edits, messages, unknown },
    usage: {
      cumulative: events.findLast(e => e.type === 'turn.completed')?.usage ?? null,
      actors: current.filter(r => r.usage).map(r => ({ id: r.id, actor: r.actor, timestamp: r.timestamp, ...r.usage })),
    },
  };
}

export default {
  observe,
  name: 'codex',
  package: 'codex',
  // A null model is the profile's for the agent, and Codex's own default for the judge.
  defaults: { model: null, judgeModel: null, configs: 'with', permissionMode: 'approve-for-me' },
  // Codex reports no cost, and skill activation cannot be told from its events.
  measures: { cost: false, skillRead: false },
  // The plugin cache contains both the skills and the role files.
  installDirs: [],
  skillsDir: null,

  invocation: (skill, text) => `$ai-factory:${skill}${text ? ' ' + text : ''}`,

  supports(testCase, config) {
    if (config !== 'with') return 'the plugin is installed for the whole profile, so there is no run without the skill';
    if (JSON.stringify(testCase).includes('$SKILLS_DIR')) return 'its skills are in the profile, not in the workdir';
    return null;
  },

  async preflight({ args, alsoInstall, regrade, dryRun }) {
    if (!dryRun) execFileSync('codex', ['--version'], { stdio: 'ignore', timeout: 15000 });
    if (regrade) return;
    // Every skill comes with the plugin, and these flags only mean something to Claude.
    if (alsoInstall.length || ['--budget', '--permission-mode'].some(flag => args.includes(flag))) {
      throw new Error('Codex takes no --also, --budget or --permission-mode: the plugin installs every skill');
    }
    if (dryRun) return;
    const pkg = path.join(REPO, 'packages', 'codex');
    const { version } = JSON.parse(await readFile(path.join(pkg, '.codex-plugin/plugin.json')));
    const plugins = JSON.parse(execFileSync('codex', ['plugin', 'list', '--marketplace', 'edezacas', '--json'],
      { encoding: 'utf8', timeout: 60000 }));
    if (!plugins.installed.some(p => p.pluginId === 'ai-factory@edezacas' && p.enabled && p.version === version)) {
      throw new Error('Enable the matching plugin with codex plugin add ai-factory@edezacas');
    }
    const installed = path.join(codexHome, 'plugins/cache/edezacas/ai-factory', version);
    for (const entry of await readdir(pkg, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const file = path.relative(pkg, path.join(entry.parentPath, entry.name));
      const actual = await readFile(path.join(installed, file)).catch(() => null);
      if (!actual?.equals(await readFile(path.join(pkg, file)))) {
        throw new Error('Installed plugin differs from packages/codex: ' + file);
      }
    }
    this.setupSkillsDir = path.resolve(installed, 'skills');
  },

  async prepare() {},

  async turn({ cwd, input, session, timeout, model, siblings }) {
    const turn = await invoke('codex', codexArgs(model, session, siblings), { cwd, timeout, input });
    const events = parseEvents(turn.stdout);
    const thread = codexThread(events, session);
    const failure = events.find(e => e.type === 'turn.failed')?.error?.message || turn.err?.message ||
      summarizeCodex(events).metrics.run_error || (!thread && 'Missing or changed Codex thread id');
    const rows = await codexEvidence(codexHome, cwd, thread);
    return { ...turn, rows, session: thread, failure: failure || null };
  },

  // Codex sessions remain in the active profile.
  async finish() {},

  summarize: summarizeCodex,

  // The session records hold what exec --json leaves out: subagents, their models and edits.
  async afterRun({ lastTurn, dir }) {
    const evidence = lastTurn.rows;
    await writeFile(path.join(dir, 'native-tools.json'), JSON.stringify(evidence, null, 2) + '\n');
  },

  async activity(events, dir) {
    const evidence = await readFile(path.join(dir, 'native-tools.json'), 'utf8').then(JSON.parse, () => null);
    return events || evidence ? codexActivityOf(evidence, events ?? []) : null;
  },

  // Without the user's config, plugins or MCP servers, read-only, and not kept as a session.
  async judge({ prompt, model, cwd, timeout }) {
    const { stdout, stderr, timedOut } = await invoke('codex', ['exec', '--json', '--ephemeral', '--ignore-user-config',
      '--sandbox', 'read-only', '--skip-git-repo-check', ...(model ? ['--model', model] : []), '-'], { cwd, timeout, input: prompt });
    const { text, metrics } = summarizeCodex(parseEvents(stdout));
    return { text, cost: null, total_tokens: metrics.total_tokens || null, stderr, timedOut };
  },
};
