import { spawnSync } from 'node:child_process';
import { closeSync, existsSync, openSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

// Only defects in the candidate spend the correction budget.
export const defect = message => Object.assign(Error(message), { defect: true });

function steps(file) {
  const { gate } = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(gate) || !gate.length || !gate.every(step => typeof step?.run === 'string' && step.run.trim()))
    throw Error('Invalid or empty gate in ' + file);
  return gate;
}

// Project output would fill the coordinator's context, so only the end of a failure reaches it.
export function quiet(command, cwd, dir) {
  const log = join(dir, 'output.log');
  const out = openSync(log, 'w', 0o600);
  const result = spawnSync(command, { cwd, shell: true, stdio: ['ignore', out, out] });
  closeSync(out);
  if (result.error) throw result.error;
  if (result.status !== 0)
    console.error(readFileSync(log, 'utf8').trimEnd().split('\n').slice(-40).join('\n').slice(-4000) + '\nFull output: ' + log);
  return result.status;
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
    const status = quiet(run, cwd, dirname(baseline));
    // The shell reports a missing command as 127, usually an incomplete setup.
    if (status === 127) throw Error(`Command not found at ${name ?? run}, check the setup`);
    if (status !== 0) throw defect(`Gate FAIL at ${name ?? run}`);
  }
  console.error(`gate: pass (${all.length} steps)`);
}
