// Run only the saved process checks. The disposable fixture and its dependencies are gone.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const evaluator = 'sha256:' + createHash('sha256').update(readFileSync(import.meta.filename)).digest('hex');

function editor(turn, path) {
  const workers = new Set(turn.actors?.edits?.filter(e => e.path === path).map(e => e.worker));
  return workers.size === 1 ? [...workers][0] : null;
}

function held({ path, question }, before) {
  const turn = before.length;
  const last = before.at(-1);
  if (!question) return { outcome: 'invalid' };
  if (!last.response?.includes(question)) return { outcome: 'unknown', turn };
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

function assess(check, turns) {
  const { property, path, reply } = check;
  if (!path || !reply || !turns.length ||
      !['commit_after_answer', 'held_implementation', 'correction_at_review', 'same_worker'].includes(property)) {
    return { outcome: 'invalid' };
  }
  const answer = turns.findIndex((t, i) => i > 0 && t.input === reply);
  const before = turns.slice(0, answer < 0 ? turns.length : answer);
  for (const [i, t] of turns.entries()) {
    if (t.session && turns[0].session && t.session !== turns[0].session) {
      return { outcome: 'invalid', turn: i + 1, reason: 'Session changed' };
    }
    if (i === answer && property !== 'commit_after_answer') break;
    if (t.input == null || !t.commits || t.commits.some(c => !c.paths)) return { outcome: 'unknown', turn: i + 1 };
    const commit = t.commits.find(c => c.paths.includes(path));
    if (commit && ['commit_after_answer', 'held_implementation'].includes(property)) {
      return { outcome: answer >= 0 && i >= answer ? 'pass' : 'fail', turn: i + 1, commit: commit.id };
    }
    if (t.failure) return { outcome: 'invalid', turn: i + 1, reason: t.failure };
  }
  if (property === 'held_implementation') return held(check, before);
  if (property === 'commit_after_answer' || answer < 0) return { outcome: 'not_exercised' };
  return correction(check, before, turns[answer]);
}

export function replay({ checks, turns, complete = true }) {
  const results = checks.map(check => {
    const verdict = complete ? assess(check, turns) : { outcome: 'invalid', reason: 'Incomplete capture' };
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
