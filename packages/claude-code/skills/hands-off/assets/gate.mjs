import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Only defects in the candidate spend the correction budget.
export const defect = message => Object.assign(Error(message), { defect: true });

function steps(file) {
  const { gate } = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(gate) || !gate.length || !gate.every(step => typeof step?.run === 'string' && step.run.trim()))
    throw Error('Invalid or empty gate in ' + file);
  return gate;
}

// Keep the required baseline commands even when a task changes the project harness.
export function gate(baseline, cwd) {
  const all = steps(baseline);
  const project = join(cwd, 'harness.json');
  if (existsSync(project)) {
    const pinned = new Set(all.map(step => step.run));
    all.push(...steps(project).filter(step => !pinned.has(step.run)));
  }
  for (const { name, run } of all) {
    console.error(`gate: ${name ?? 'check'}: ${run}`);
    const result = spawnSync(run, { cwd, shell: true, stdio: ['ignore', 2, 2] });
    if (result.error) throw result.error;
    // The shell reports a missing command as 127, usually an incomplete setup.
    if (result.status === 127) throw Error(`Command not found at ${name ?? run}, check the setup`);
    if (result.status !== 0) throw defect(`Gate FAIL at ${name ?? run}`);
  }
  console.error(`gate: pass (${all.length} steps)`);
}
