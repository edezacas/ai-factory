// Every adapter in this folder meets the contract described in ../lib.mjs, so the runner
// needs no change for a new client. A new adapter is tested here without editing this file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ADAPTER_KEYS, METRICS, formatActivity, shellWriteTargets } from '../lib.mjs';

const REPO = path.resolve(import.meta.dirname, '..', '..');
const names = (await readdir(import.meta.dirname))
  .filter((f) => f.endsWith('.mjs') && !f.endsWith('.test.mjs'))
  .map((f) => f.slice(0, -4));

for (const name of names) {
  const { default: adapter } = await import(`./${name}.mjs`);

  test(`${name}: exports the whole contract under its file name`, () => {
    assert.deepEqual(ADAPTER_KEYS.filter((k) => !(k in adapter)), []);
    assert.equal(adapter.name, name);
    for (const k of ['invocation', 'supports', 'preflight', 'prepare', 'turn', 'finish', 'summarize', 'afterRun', 'activity', 'judge']) {
      assert.equal(typeof adapter[k], 'function', k);
    }
    assert.ok(Array.isArray(adapter.installDirs));
    assert.deepEqual(Object.keys(adapter.measures).sort(), ['cost', 'skillRead']);
    assert.deepEqual(['configs', 'judgeModel', 'model', 'permissionMode'].filter((k) => !(k in adapter.defaults)), []);
  });

  test(`${name}: writes a skill invocation and says which cases it cannot run`, () => {
    const text = adapter.invocation('delegate', 'Implement notes/x.md.');
    assert.match(text, /delegate/);
    assert.ok(text.endsWith(' Implement notes/x.md.'));
    assert.ok(!adapter.invocation('tune', '').endsWith(' '));
    const plain = { id: 1, prompt: 'Add a test.' };
    assert.equal(adapter.supports(plain, 'with'), null);
    for (const config of ['with', 'without']) {
      const reason = adapter.supports(plain, config);
      assert.ok(reason === null || typeof reason === 'string');
    }
    if (adapter.skillsDir === null) assert.equal(typeof adapter.supports({ ...plain, checks: [{ run: 'cat $SKILLS_DIR/x' }] }, 'with'), 'string');
  });

  test(`${name}: builds into packages/${adapter.package}`, () => {
    assert.ok(existsSync(path.join(REPO, 'clients', adapter.package)), 'no clients/ folder');
    assert.ok(existsSync(path.join(REPO, 'packages', adapter.package)), 'no generated package');
  });

  test(`${name}: summarizes an empty run with every common metric, as a failure`, () => {
    const { text, metrics } = adapter.summarize([], 'delegate');
    assert.equal(typeof text, 'string');
    assert.deepEqual(METRICS.filter((k) => !(k in metrics)), []);
    if (!adapter.measures.cost) assert.equal(metrics.cost_usd, null);
    if (!adapter.measures.skillRead) assert.equal(metrics.skill_read, null);
  });

  test(`${name}: gives the judge the common activity shape`, async (t) => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'ai-factory-contract-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    assert.equal(await adapter.activity(null, dir), null);
    const activity = await adapter.activity([], dir);
    assert.match(activity, /^SUBAGENTS THE MAIN SESSION LAUNCHED/);
    assert.match(activity, /CODE AND TEST FILES THE MAIN SESSION WROTE ITSELF/);
  });
}

test('the common activity says what is unknown instead of leaving it out', () => {
  const text = formatActivity({
    subagents: [{ role: 'implementer', model: 'm', prompt: null, firstCommand: 'cat task.md', wrote: ['src/a.ts', 'PLAN.md'] }],
    mainWrote: ['docs/x.md', 'src/b.ts', 'src/b.ts'],
    followups: [{ to: 'stage-1', message: null }],
    unknown: ['prompts are encrypted'],
  });
  assert.match(text, /- implementer \(m\): \(prompt not recorded\); first command: "cat task.md"; code and test files it wrote: src\/a.ts/);
  assert.match(text, /WROTE ITSELF \(subagents excluded\):\n- src\/b.ts\n\n/);
  assert.match(text, /- to stage-1: \(message not recorded\)/);
  assert.match(text, /WHAT THESE RECORDS CANNOT SHOW:\n- prompts are encrypted$/);
});

test('in-place edits count script targets but ignore paths in the editing expression', () => {
  assert.deepEqual(shellWriteTargets("sed -i '/Stage 1/a Export from order.ts' docs/PROGRESS.md"), []);
  assert.deepEqual(shellWriteTargets(`sed -i 's|old.ts|new.ts|g' "src/a.ts" src/b.ts`), ['src/a.ts', 'src/b.ts']);
  assert.deepEqual(shellWriteTargets(`perl -i -pe "s/old.ts/new.ts/g" src/app.js`), ['src/app.js']);
});
