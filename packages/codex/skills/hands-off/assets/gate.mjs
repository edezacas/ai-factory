#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

function steps(file) {
  const { gate } = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(gate) || !gate.length || !gate.every(step => typeof step?.run === 'string' && step.run.trim()))
    throw Error('Invalid or empty gate in ' + file);
  return gate;
}

// Keep the required baseline commands even when a task changes the project harness.
const [flag, baseline] = process.argv.slice(2);
const gate = flag === '--harness' ? steps(baseline) : [];
if (!gate.length || existsSync('harness.json')) {
  const pinned = new Set(gate.map(step => step.run));
  gate.push(...steps('harness.json').filter(step => !pinned.has(step.run)));
}

for (const { name, run } of gate) {
  console.log(`gate: ${name ?? 'check'}: ${run}`);
  const result = spawnSync(run, { shell: true, stdio: ['ignore', 'inherit', 'inherit'] });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    console.log(`gate: FAIL at ${name ?? run}`);
    process.exit(1);
  }
}
console.log(`gate: pass (${gate.length} of ${gate.length} steps)`);
