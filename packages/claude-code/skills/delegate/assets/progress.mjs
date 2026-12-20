// Reads the stage table of PLAN.md and writes PROGRESS.md. Used by stage.mjs; every function takes and returns text.
// Anything it cannot read is thrown as an error for the main session.
import { basename } from 'node:path';

const cells = line => line.split(/(?<!\\)\|/).slice(1, -1).map(c => c.trim());

export function readStages(plan) {
  const rows = plan.split('\n').filter(l => l.trim().startsWith('|')).map(l => cells(l.trim()));
  const columns = ['#', 'Stage', 'Task file', 'Checkpoint'];
  const start = rows.findIndex(r => columns.every(c => r.includes(c)));
  if (start < 0) throw new Error(`PLAN.md has no table with the columns ${columns.join(', ')}`);
  const header = rows[start];
  return rows.slice(start + 2).map(row => {
    if (row.length !== header.length) throw new Error(`PLAN.md: the row "${row.join(' | ')}" needs ${header.length} cells`);
    const [number, name, file, checkpoint] = columns.map(c => row[header.indexOf(c)]);
    if (!/^(yes|no)$/i.test(checkpoint)) throw new Error(`PLAN.md: Checkpoint of stage ${number} must be yes or no, not "${checkpoint}"`);
    return { number, name, file: file.match(/[^\s`()[\]]+\.md/)?.[0] ?? '', checkpoint: /^yes$/i.test(checkpoint) };
  });
}

export function findStage(stages, task) {
  const stage = stages.find(s => basename(s.file) === basename(task));
  if (!stage) throw new Error(`PLAN.md has no stage with the task file ${basename(task)}`);
  return stage;
}

export function readNotes(text) {
  const notes = { decisions: [], behaviours: [], untested: [] };
  for (const line of text.split('\n').map(l => l.trim()).filter(Boolean)) {
    const [, kind, who, what] = line.match(/^(decision|behaviour|untested)(?: (\w+))?:\s*(.+)$/) ?? [];
    if (kind === 'decision' && ['user', 'implementer'].includes(who)) notes.decisions.push(`${what} (${who})`);
    else if (kind === 'behaviour' && ['user', 'main'].includes(who)) notes.behaviours.push(`${what} (accepted by ${who})`);
    else if (kind === 'untested' && !who) notes.untested.push(`- ${what}`);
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

// The review starts at the first stage after the previous checkpoint. A stage closed again after
// its own checkpoint is still under review, so it does not count as the previous one.
function reviewStart(done, stages, current) {
  const entries = done
    .map(line => ({ line, stage: stages.find(s => s.number === line.match(/^- Stage ([^\s,]+),/)?.[1]) }))
    .filter(e => e.stage);
  const previous = entries.findLastIndex(e => e.stage.checkpoint && e.stage !== current);
  const { line } = entries[previous + 1];
  const base = line.match(/base `([0-9a-f]{7,40})`/)?.[1];
  if (!base) throw new Error(`PROGRESS.md has no base commit in "${line}"`);
  return base;
}

// `progress` is the last committed text, and `next` in the result names the end of the review as HEAD.
export function closeStage({ progress, stages, stage, base, message, notes }) {
  const list = values => values.map(v => v.replace(/\.$/, '')).join('; ') || 'none';
  let text = withoutQuestion(progress);
  if (!/^\*\*Status:\*\*/m.test(text)) throw new Error('PROGRESS.md has no line **Status:**');
  const done = [
    ...items(text, 'Done'),
    `- Stage ${stage.number}, ${stage.name}: base \`${base}\`. ${message.split('\n')[0].replace(/\.$/, '')}. `
      + `Decisions: ${list(notes.decisions)}. Behaviour chosen by the implementer: ${list(notes.behaviours)}.`,
  ];
  const untested = [...items(text, 'Left to test'), ...notes.untested];
  items(text, 'Next step');

  const closed = new Set(done.map(l => l.match(/^- Stage ([^\s,]+),/)?.[1]));
  const following = stages.find(s => !closed.has(s.number));
  const build = following && `build stage ${following.number}, ${following.name}, from \`${following.file}\`.`;
  const review = stage.checkpoint || !following;
  const next = review
    ? `Wait for the user's review of \`${reviewStart(done, stages, stage)}..HEAD\`, then ${build ?? 'finish the work.'}`
    : `B${build.slice(1)}`;

  text = text.replace(/^\*\*Status:\*\*.*$/m, () =>
    `**Status:** ${review ? `waiting for review after stage ${stage.number}` : 'in progress'}`);
  if (review) text = text.replace(/Last checkpoint: [^.\n]*/, () => `Last checkpoint: stage ${stage.number}`);
  text = setSection(text, 'Done', done.join('\n'));
  text = setSection(text, 'Left to test', untested.join('\n') || '- nothing');
  text = setSection(text, 'Next step', next);
  return { text: `${text.trimEnd()}\n`, next, review };
}
