// Process helpers shared by the runner and every client adapter.
import { spawn } from 'node:child_process';

// Without the session variables, because a nested claude behaves differently when
// the runner itself is launched from a Claude Code session.
export function cleanEnv() {
  const inherited = /^(CLAUDECODE$|CLAUDE_PID$|CLAUDE_EFFORT$|CLAUDE_CODE_(?!OAUTH_TOKEN$))/;
  return Object.fromEntries(Object.entries(process.env).filter(([k]) => !inherited.test(k)));
}

export function invoke(binary, argv, { cwd, timeout, input }) {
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
    const done = (err) => {
      if (timer) clearTimeout(timer);
      resolve({ err, stdout, stderr, durationMs: Date.now() - started, timedOut: child.killed });
    };
    timer = setTimeout(() => child.kill('SIGKILL'), timeout);
    child.on('error', done);
    child.on('close', (code) => done(code === 0 ? null : new Error(`exit ${code}`)));
  });
}

export function parseEvents(stdout) {
  const events = [];
  for (const line of stdout.split('\n')) {
    if (!line.startsWith('{')) continue;
    try {
      events.push(JSON.parse(line));
    } catch {}
  }
  return events;
}

export const mapValues = (obj, fn) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, fn(v, k)]));

// ------------------------------------------------------------- the adapter contract
//
// Each file in evals/clients/ (tests aside) is one client, and its default export is:
//   name, package        its --client value and its folder in packages/
//   defaults             { model, judgeModel, configs, permissionMode }; null model means the client's own default.
//                        Optional routerModel recognizes questions in a private conversation
//   measures             { cost, skillRead }: what its runs can report
//   installDirs          folders it installs into the workdir, never read as the agent's work
//   skillsDir            where the workdir's installed skills live, for $SKILLS_DIR in cases; null if not in the workdir
//   setupSkillsDir       optional directory verified in preflight, for setup scripts only
//   invocation(skill, text) the message that invokes a skill by name, as a user of this client types it
//   suiteDefaults(skill)  optional client settings for a named suite
//   supports(testCase, config) null, or why this client cannot run the case in that config
//   preflight(options)   throws if the client or its package is not ready
//   prepare(workdir, …)  installs the skill under test, the --also companions and the case's `agents`
//   turn({ cwd, input, session, timeout, model, permissionMode, budget, siblings })
//                        one turn, resuming `session`; returns { stdout, stderr, timedOut, session, failure }.
//                        `siblings`, if set, is a folder outside cwd the session may write to, with network access
//   finish(cwd)          removes what the session left outside the workdir
//   summarize(events, skillName) → { text, metrics } with every key in METRICS, null when unknown
//                        optional finalMessage excludes interim commentary for conditional replies
//   observe({ events, cwd, rows, number }) → { actors, usage } for one turn, with null for missing evidence.
//                        Only confirmed file edits identify workers. Usage totals can be cumulative.
//   afterRun({ stdout, workdir, dir, lastTurn }) saves any record the judge needs that the workdir loses
//   activity(events, dir) → formatActivity(...) or null
//   judge({ prompt, model, cwd, timeout }) → { text, cost, total_tokens, stderr, timedOut }, run by the same client
export const ADAPTER_KEYS = ['name', 'package', 'defaults', 'measures', 'installDirs', 'skillsDir', 'invocation',
  'supports', 'preflight', 'prepare',
  'turn', 'finish', 'summarize', 'observe', 'afterRun', 'activity', 'judge'];

// Every summarize() returns these keys. A client that cannot know one gives null.
export const METRICS = ['turns', 'tool_calls', 'input_tokens', 'output_tokens', 'cache_read_tokens',
  'total_tokens', 'cache_hit_rate', 'cost_usd', 'skill_read', 'run_error'];

// Files a shell command writes, and only those: a heredoc that writes PLAN.md may mention a
// .ts path without writing it. Writes count by redirection, tee, sed -i and perl -i.
export function shellWriteTargets(command) {
  const text = String(command)
    .replace(/<<-?\s*['"]?(\w+)['"]?\n[\s\S]*?\n\1\b/g, '')
    // A quoted edit program can contain filenames, redirects and command separators.
    .replace(/(\b(?:sed|perl)\s+-i[\w.]*)[ \t]+(?:-\w*e[ \t]*)?(?:'[^']*'|"(?:\\.|[^"\\])*")/g, '$1');
  return [
    ...[...text.matchAll(/(?:^|[^0-9&<])>>?\s*([^\s;&|<>]+)/g)].map((m) => m[1]),
    ...[...text.matchAll(/\btee\s+(?:-a\s+)?([^\s;&|<>]+)/g)].map((m) => m[1]),
    ...text
      .split(/&&|\|\||;|\n/)
      .filter((part) => /\b(sed|perl)\s+-i/.test(part))
      .flatMap((part) => [...part.matchAll(/[\w./-]+\.[jt]sx?\b/g)].map((m) => m[0])),
  ];
}

const isScript = (f) => /\.[jt]sx?$/.test(f);
const quote = (text, max) => JSON.stringify(String(text).slice(0, max));

// What the judge cannot read in the response or the files, in the same shape for every
// client. A subagent: { role, model, prompt } and, when known, firstCommand and wrote;
// a null prompt is one the records do not show. `unknown` says what this client's records
// cannot show, so a missing record is not read as something that did not happen.
export function formatActivity({ subagents = [], mainWrote = [], followups = [], unknown = [] }) {
  const launched = subagents.map((s) =>
    `- ${s.role ?? 'general-purpose'} (${s.model ?? 'did not run'}): ${s.prompt == null ? '(prompt not recorded)' : quote(s.prompt, 2000)}` +
    (s.firstCommand ? `; first command: ${quote(s.firstCommand, 300)}` : '') +
    (s.wrote?.length ? `; code and test files it wrote: ${[...new Set(s.wrote.filter(isScript))].join(', ') || '(none)'}` : ''));
  const wrote = [...new Set(mainWrote.filter(isScript))];
  return [
    `SUBAGENTS THE MAIN SESSION LAUNCHED, WITH THEIR MODEL AND THE START OF THEIR PROMPT:\n${launched.join('\n') || '(none)'}`,
    `CODE AND TEST FILES THE MAIN SESSION WROTE ITSELF (subagents excluded):\n${wrote.map((f) => `- ${f}`).join('\n') || '(none)'}`,
    ...(followups.length
      ? [`MESSAGES THE MAIN SESSION SENT TO A SUBAGENT IT HAD ALREADY LAUNCHED:\n${followups
          .map((m) => `- to ${m.to}: ${m.message == null ? '(message not recorded)' : quote(m.message, 2000)}`).join('\n')}`]
      : []),
    ...(unknown.length ? [`WHAT THESE RECORDS CANNOT SHOW:\n${unknown.map((u) => `- ${u}`).join('\n')}`] : []),
  ].join('\n\n');
}

// A string inside checks names a flat group in the same case file.
// Expand before client filtering, preserving the order and identity of each check.
export function expandChecks({ evals, checkGroups = {} }) {
  return evals.map(c => ({
    ...c,
    checks: (c.checks ?? []).flatMap(check => {
      if (typeof check !== 'string') return [check];
      const group = checkGroups[check];
      if (!Array.isArray(group)) throw new Error(`Unknown check group ${check} in case ${c.id}`);
      return group;
    }),
  }));
}
