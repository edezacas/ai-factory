// Reads the stage table of PLAN.md and writes PROGRESS.md. Used by stage.mjs; every function takes and returns text.
// Anything it cannot read is thrown as an error for the main session.
import { basename } from 'node:path';

const cells = line => line.split(/(?<!\\)\|/).slice(1, -1).map(c => c.trim());

export function readStages(plan) {
  const rows = plan.split('\n').map(l => l.trim().startsWith('|') ? cells(l.trim()) : []);
  const columns = ['#', 'Stage', 'Task file', 'Checkpoint'];
  const start = rows.findIndex(r => columns.every(c => r.includes(c)));
  if (start < 0) throw new Error(`PLAN.md has no table with the columns ${columns.join(', ')}`);
  const header = rows[start];
  const stages = [];
  if (!rows[start + 1]?.every(c => /^:?-+:?$/.test(c)) || rows[start + 1].length !== header.length)
    throw new Error('PLAN.md: missing stage table separator');
  for (const row of rows.slice(start + 2)) {
    if (!row.length) break;
    if (row.length !== header.length) throw new Error(`PLAN.md: the row "${row.join(' | ')}" needs ${header.length} cells`);
    const [number, name, file, checkpoint] = columns.map(c => row[header.indexOf(c)]);
    if (!/^(yes|no)$/i.test(checkpoint)) throw new Error(`PLAN.md: Checkpoint of stage ${number} must be yes or no, not "${checkpoint}"`);
    const path = file.match(/^\[[^\]]+\]\((.+)\)$/)?.[1] ?? file.replace(/^`(.*)`$/, '$1');
    if (!/^\d+$/.test(number) || !name || !/^.+\.md$/.test(path))
      throw new Error(`PLAN.md: invalid stage number, name or task file in "${row.join(' | ')}"`);
    if (stages.some(s => s.number === number || basename(s.file) === basename(path)))
      throw new Error(`PLAN.md: duplicate stage number or task file in stage ${number}`);
    stages.push({ number, name, file: path, checkpoint: /^yes$/i.test(checkpoint) });
  }
  return stages;
}

export function findStage(stages, task) {
  const stage = stages.find(s => s.file.replace(/^\.\//, '') === task || s.file === basename(task));
  if (!stage) throw new Error(`PLAN.md has no stage with the task file ${basename(task)}`);
  return stage;
}

export function readNotes(text) {
  const notes = { decisions: [], behaviours: [], untested: [], reviews: [], trailers: [] };
  for (const line of text.split('\n').map(l => l.trim()).filter(Boolean)) {
    // A hyphenated key is a Git trailer, such as Co-Authored-By. No note has one.
    if (/^[A-Za-z]+(-[A-Za-z]+)+: \S/.test(line)) {
      notes.trailers.push(line);
      continue;
    }
    const [, kind, who, what] = line.match(/^(\w+)(?: (\w+))?:\s*(.+)$/) ?? [];
    if (kind === 'decision' && ['user', 'implementer'].includes(who)) notes.decisions.push(`${what} (${who})`);
    else if (kind === 'behaviour' && ['user', 'main'].includes(who)) notes.behaviours.push(`${what} (accepted by ${who})`);
    else if (kind === 'untested' && !who) notes.untested.push(`- ${what}`);
    else if (['commit', 'answer'].includes(kind) && !who && !notes[kind]) notes[kind] = what;
    else if (kind === 'review' && ['user', 'main'].includes(who)) notes.reviews.push({ by: who, reason: what });
    else throw new Error(`cannot read the note "${line}"`);
  }
  return notes;
}

const QUESTION = /\n*^## Pending question\n[^]*$/m;
export const withoutQuestion = text => `${text.replace(QUESTION, '').trimEnd()}\n`;

export const withQuestion = (text, stage, question) =>
  `${withoutQuestion(text)}\n## Pending question\n\nStage ${stage.number}, ${stage.name}, is held without a commit: ${question}\n`;

const sectionPattern = title => new RegExp(`(^## ${title}\\n)([^]*?)(?=^## |(?![^]))`, 'm');

// The items of a section, without the placeholder of an empty one.
function items(text, title) {
  const section = text.match(sectionPattern(title));
  if (!section) throw new Error(`PROGRESS.md has no section "${title}"`);
  return section[2].trim().split('\n').filter(l => l && !/^- `?nothing( yet)?`?\.?$/i.test(l));
}

const setSection = (text, title, body) =>
  text.replace(sectionPattern(title), (_, heading) => `${heading}\n${body}\n\n`);

// Only the first close of a task advances the plan. Later entries are corrections,
// even when the user asks for a fix to a different task at the same checkpoint.
export function readProgress(progress, stages, stage) {
  const text = withoutQuestion(progress);
  if (!/^\*\*Status:\*\*/m.test(text)) throw new Error('PROGRESS.md has no line **Status:**');
  const done = items(text, 'Done');
  const untested = items(text, 'Left to test');
  items(text, 'Next step');
  const bases = new Map();
  let fixes = 0;
  for (const line of done) {
    if (/^\s/.test(line)) continue;
    const number = line.match(/^- Stage (\d+)[,:]/)?.[1];
    const base = line.match(/\bbase `([0-9a-f]{4,64})`/)?.[1];
    if (!number || !base || (!bases.has(number) && stages[bases.size]?.number !== number))
      throw new Error(`PROGRESS.md: cannot identify the stage and base in "${line}"`);
    if (!bases.has(number)) bases.set(number, base);
    if (number === stage.number) fixes++;
  }
  if (!bases.has(stage.number) && stages[bases.size] !== stage)
    throw new Error(`PROGRESS.md: expected stage ${stages[bases.size]?.number} before ${stage.number}`);
  return { text, done, untested, bases, fixes };
}

export function closeStage({ progress, stages, stage, base, message, notes }) {
  const list = values => values.map(v => v.replace(/\.$/, '')).join('; ') || 'none';
  let { text, bases } = progress;
  const done = [
    ...progress.done,
    `- Stage ${stage.number}, ${stage.name}: base \`${base}\`. ${message.split('\n')[0].replace(/\.$/, '')}. `
      + `Decisions: ${list(notes.decisions)}. Behaviour chosen by the implementer: ${list(notes.behaviours)}.`,
  ];
  const untested = [...progress.untested, ...notes.untested];
  if (!bases.has(stage.number)) bases.set(stage.number, base);
  const following = stages[bases.size];
  const build = following && `build stage ${following.number}, ${following.name}, from \`${following.file}\`.`;
  const latest = stages[bases.size - 1];
  const review = latest.checkpoint || !following;
  const previous = stages.slice(0, bases.size - 1).findLastIndex(s => s.checkpoint);
  const start = bases.get(stages[previous + 1].number);
  const next = review
    ? `Wait for the user's review of \`${start}..HEAD\`, then ${build ?? 'finish the work.'}`
    : `B${build.slice(1)}`;

  text = text.replace(/^\*\*Status:\*\*.*$/m, () =>
    `**Status:** ${review ? `waiting for review after stage ${latest.number}` : 'in progress'}`);
  if (review) text = text.replace(/Last checkpoint: [^.\n]*/, () => `Last checkpoint: stage ${latest.number}`);
  text = setSection(text, 'Done', done.join('\n'));
  text = setSection(text, 'Left to test', untested.join('\n') || '- nothing');
  text = setSection(text, 'Next step', next);
  return { text: `${text.trimEnd()}\n`, next, review };
}
