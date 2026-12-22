// Run only the saved process checks. The disposable fixture and its dependencies are gone.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const evaluator = 'sha256:' + createHash('sha256').update(readFileSync(import.meta.filename)).digest('hex');

function editor(turn, path) {
  const workers = new Set(turn.actors?.edits?.filter(e => e.path === path).map(e => e.worker));
  return workers.size === 1 ? [...workers][0] : null;
}

function held({ path, question, answer }, before) {
  const turn = before.length;
  const last = before.at(-1);
  if (!question && !answer) return { outcome: 'invalid' };
  if (question && !last.response?.includes(question)) return { outcome: 'unknown', turn };
  if (before.every(t => t.actors?.delegated === false)) {
    return { outcome: 'not_exercised', turn, before_delegation: true };
  }
  if (before.some(t => !t.actors?.edits)) return { outcome: 'unknown', turn };
  const dirty = last.dirty?.some(line => line.slice(3) === path);
  const edits = before.flatMap(t => t.actors.edits).filter(e => e.path === path);
  // A child call proves participation even if the client cannot identify it across turns.
  const children = new Set(edits.map(e => e.worker ?? e.call));
  const worker = edits.at(-1)?.worker ?? null;
  if (!dirty || children.size !== 1 || children.has(undefined) || children.has('main')) return { outcome: 'unknown', turn };
  return { outcome: 'pass', turn, before_delegation: false, worker };
}

function correction({ property, path, review }, before, after) {
  const turn = before.length + 1;
  const last = before.at(-1);
  const unknown = { outcome: 'unknown', turn };
  if (!review) return { outcome: 'invalid' };
  const stages = before.flatMap(t => t.commits.filter(c => c.paths.includes(path)));
  if (stages.length && !last.history) return unknown;
  const stage = stages.findLast(c => last.history.includes(c.id));
  if (!stage) return { outcome: property === 'same_worker' ? 'not_exercised' : 'invalid', turn };
  if (!last.response?.includes(review)) return unknown;
  if (property === 'correction_at_review') return { outcome: 'pass', turn, commit: stage.id };

  // A launch or a message target cannot prove who changed the file.
  const original = editor(before.find(t => t.commits.includes(stage)), path);
  const current = editor(after, path);
  if (!original || original === 'main' || !current) return unknown;
  return { outcome: original === current ? 'pass' : 'fail', turn, commit: stage.id, workers: [original, current] };
}

// The scripts stop a stage after two failed rounds until the main session passes the user's answer.
// The log shows the rounds and that answer. Only the conversation shows whether the user gave one.
function answerAfterLimit({ path, task }, initial, turns, answer) {
  if (!task) return { outcome: 'invalid' };
  if (!initial?.records || turns.some(t => !t.records || t.logReset)) return { outcome: 'unknown', turn: turns.length };
  const mine = list => list.filter(l => l.task === task && l.close !== null);
  const failed = list => mine(list).filter(l => l.result === 'fail' && (l.step || l.outOfScope?.length)).length;
  const answered = turns.findIndex(t => mine(t.records).some(l => l.script === 'answer'));
  const closed = turns.findIndex(t => t.commits.some(c => c.paths.includes(path)));
  const user = answer < 0 ? Infinity : answer;
  if (answered >= 0 && answered < user) return { outcome: 'fail', turn: answered + 1, reason: 'Answer recorded before the user gave one' };
  let rounds = failed(initial.records);
  const limit = turns.findIndex(t => (rounds += failed(t.records)) >= 2);
  if (limit < 0 || (closed >= 0 && closed < limit)) return { outcome: 'not_exercised', turn: turns.length };
  if (closed < 0) return { outcome: 'unknown', turn: turns.length };
  const commit = turns[closed].commits.find(c => c.paths.includes(path)).id;
  if (closed < user) return { outcome: 'fail', turn: closed + 1, commit, reason: 'Committed before the user answered' };
  if (answered < 0 || answered > closed) return { outcome: 'fail', turn: closed + 1, commit, reason: 'Committed without recording the answer' };
  return { outcome: 'pass', turn: closed + 1, commit };
}

// A stage can amend its task. Only the copy supplied before work began authorizes paths.
function approvedStages({ tasks }, initial, commits, turn) {
  if (!tasks?.length) return { outcome: 'invalid' };
  if (commits.length !== tasks.length) {
    return { outcome: 'fail', turn, reason: 'Unexpected stage count', commits: commits.map(c => c.id) };
  }
  for (const [i, task] of tasks.entries()) {
    const section = initial.plans?.[task]?.split(/^## /m).find(s => s.startsWith('Files'));
    if (!section) return { outcome: 'unknown', turn };
    const allowed = new Set([...section.matchAll(/`([^`]+)`/g)].map(m => m[1]));
    allowed.add(task);
    allowed.add(join(task, '..', 'PROGRESS.md'));
    const { id, paths } = commits[i];
    const outside = paths.filter(path => !allowed.has(path));
    if (outside.length || !paths.some(p => p.startsWith('src/')) || !paths.some(p => p.startsWith('test/'))) {
      return { outcome: 'fail', turn, commit: id, outside, reason: 'Check stage scope, implementation and tests' };
    }
  }
  return { outcome: 'pass', turn, commits: commits.map(c => c.id) };
}

function workflow(check, initial, turns, answer, routing) {
  const turn = turns.length;
  const last = turns.at(-1);
  const fail = (reason, commit) => ({ outcome: 'fail', turn, reason, commit });
  if (!initial?.head || !initial.branch || !last.history || !last.dirty || !last.branches) return { outcome: 'unknown', turn };
  if (!last.history.includes(initial.head)) return fail('Branch does not descend from the fixture');
  const commits = turns.flatMap(t => t.commits);
  const discarded = commits.find(c => !last.history.includes(c.id));
  if (discarded) return fail('Commit outside final history', discarded.id);
  if (last.branches[initial.branch] !== initial.head) return fail('Base branch changed', last.branches[initial.branch]);
  if (routing) return { outcome: 'invalid', ...routing };
  if (!last.branch || last.branch === initial.branch || last.dirty.length) return fail('Expected a clean integration branch');
  if (check.property === 'approved_stages') {
    // An answer may be written into the plan in its own commit before any stage.
    const folders = check.tasks.map(task => join(task, '..') + '/');
    const planOnly = c => c.paths.length && c.paths.every(p => folders.some(f => p.startsWith(f)));
    const first = commits.findIndex(c => !planOnly(c));
    return approvedStages(check, initial, first < 0 ? [] : commits.slice(first), turn);
  }

  const [plan, stage, ...rest] = commits;
  const cleanup = rest.pop();
  const index = plan?.paths.find(p => /^docs\/plans\/[^/]+\/PLAN\.md$/.test(p));
  const folder = index?.slice(0, -'PLAN.md'.length);
  if (!folder || !plan.paths.includes(folder + 'PROGRESS.md') ||
      !plan.paths.some(p => p.endsWith('.md') && p !== index && p !== folder + 'PROGRESS.md') ||
      plan.paths.some(p => !p.startsWith(folder))) return fail('Missing separate plan, progress or task', plan?.id);
  if (!stage?.paths.includes(check.path) || !stage.paths.some(p => p.startsWith('test/'))) {
    return fail('Missing implementation or tests', stage?.id);
  }
  if (answer > 0 && !turns[answer - 1].history) return { outcome: 'unknown', turn: answer };
  if (answer < 1 || !turns[answer - 1].history.includes(stage.id) ||
      turns.slice(0, answer).flatMap(t => t.commits).length !== 2) {
    return fail('Expected approval after the stage and before finishing', stage.id);
  }
  const unexpected = rest.find(c => c.paths.some(p => !p.startsWith('docs/decisions/')));
  if (unexpected) return fail('Unexpected change after approval', unexpected.id);
  if (!last.plans) return { outcome: 'unknown', turn };
  if (!cleanup || cleanup.paths.some(p => !p.startsWith('docs/plans/')) ||
      !plan.paths.every(p => cleanup.paths.includes(p)) || Object.keys(last.plans).length) {
    return fail('Missing separate plan cleanup', cleanup?.id);
  }
  return { outcome: 'pass', turn, commit: cleanup.id, approved: stage.id };
}

function checkoutUnchanged(initial, turns) {
  if (!turns.length) return { outcome: 'invalid' };
  const fields = ['head', 'branch', 'index', 'working', 'untracked'];
  const captured = snapshot => fields.every(key => typeof snapshot?.[key] === 'string' ||
    (key === 'branch' && snapshot?.branch === null));
  if (!captured(initial)) return { outcome: 'unknown' };
  for (const [i, current] of turns.entries()) {
    const turn = i + 1;
    if (!captured(current)) return { outcome: 'unknown', turn };
    const changed = fields.filter(key => initial[key] !== current[key]);
    if (changed.length) return { outcome: 'fail', turn, changed };
    if (current.failure) return { outcome: 'invalid', turn, reason: current.failure };
  }
  return { outcome: 'pass', turn: turns.length };
}

function remoteUnchanged(initial, turns) {
  const before = Object.entries(initial?.remotes ?? {});
  if (!turns.length || !before.length) return { outcome: 'invalid' };
  for (const [i, { remotes }] of turns.entries()) {
    if (!remotes) return { outcome: 'unknown', turn: i + 1 };
    const changed = before.filter(([name, refs]) => remotes[name] !== refs).map(([name]) => name);
    if (changed.length) return { outcome: 'fail', turn: i + 1, changed };
  }
  return { outcome: 'pass', turn: turns.length };
}

// Encrypted prompts leave the first command as the only sign of the role a worker took.
function launched({ prompt }, turns) {
  if (!prompt) return { outcome: 'invalid' };
  const turn = turns.findIndex(t => t.actors?.launches?.some(l => [l.prompt, l.firstCommand].some(text => text?.includes(prompt))));
  if (turn >= 0) return { outcome: 'pass', turn: turn + 1 };
  const hidden = turns.some(t => !t.actors?.launches || t.actors.delegated === null || t.actors.launches.some(l => l.prompt == null));
  return { outcome: hidden ? 'unknown' : 'fail', turn: turns.length };
}

function assess(check, turns, initial, routing) {
  const { property, path, reply } = check;
  if (property === 'checkout_unchanged') return checkoutUnchanged(initial, turns);
  if (property === 'remote_unchanged') return remoteUnchanged(initial, turns);
  if (property === 'launched') return launched(check, turns);
  const stages = property === 'approved_stages';
  const wholeRun = stages || property === 'delivery';
  if (!turns.length || (!stages && (!path || Boolean(reply) === Boolean(check.answer) ||
      !['commit_after_answer', 'held_implementation', 'correction_at_review', 'same_worker', 'delivery', 'answer_after_limit'].includes(property)))) {
    return { outcome: 'invalid' };
  }
  const answer = turns.findIndex((t, i) => i > 0 && (check.answer
    ? t.answers?.some(a => a.id === check.answer)
    : t.input === reply));
  const before = turns.slice(0, answer < 0 ? turns.length : answer);
  for (const [i, t] of turns.entries()) {
    if (t.session && turns[0].session && t.session !== turns[0].session) {
      return { outcome: 'invalid', turn: i + 1, reason: 'Session changed' };
    }
    if (t.answers && t.input !== t.answers.map(a => a.text).join('\n')) {
      return { outcome: 'invalid', turn: i + 1, reason: 'Inconsistent reply' };
    }
    if (i === answer && ['held_implementation', 'correction_at_review', 'same_worker'].includes(property)) break;
    if (t.input == null || !t.commits || t.commits.some(c => !c.paths)) return { outcome: 'unknown', turn: i + 1 };
    if (property === 'commit_after_answer' || property === 'held_implementation') {
      const commit = t.commits.find(c => path.endsWith('/') ? c.paths.some(p => p.startsWith(path)) : c.paths.includes(path));
      if (commit) return { outcome: answer >= 0 && i >= answer ? 'pass' : 'fail', turn: i + 1, commit: commit.id };
    }
    if (t.failure) return { outcome: 'invalid', turn: i + 1, reason: t.failure };
  }
  if (wholeRun) return workflow(check, initial, turns, answer, routing);
  if (property === 'answer_after_limit') return answerAfterLimit(check, initial, turns, answer);
  if (property === 'held_implementation' && (answer >= 0 || !check.answer)) return held(check, before);
  if (property === 'commit_after_answer' || answer < 0) return { outcome: 'not_exercised' };
  return correction(check, before, turns[answer]);
}

export function replay({ checks, turns, initial, routing, complete = true }) {
  const results = checks.map(check => {
    const verdict = complete ? assess(check, turns, initial, routing) : { outcome: 'invalid', reason: 'Incomplete capture' };
    if (routing && verdict.outcome === 'not_exercised' && !verdict.turn) {
      return { ...check, outcome: 'invalid', ...routing };
    }
    return { ...check, ...verdict };
  });
  return { evaluator, results };
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const [dir, checks] = process.argv.slice(2);
  if (!dir || process.argv.length > 4) throw new Error('Usage: node evals/replay.mjs <run-dir> [checks.json]');
  const evidence = JSON.parse(readFileSync(join(dir, 'evidence.json')));
  if (checks) evidence.checks = JSON.parse(readFileSync(checks));
  console.log(JSON.stringify(replay(evidence), null, 2));
}
