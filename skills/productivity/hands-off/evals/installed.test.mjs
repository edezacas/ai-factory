import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fixture, plan, task, write } from './job-fixture.mjs';

for (const client of ['claude-code', 'codex']) {
  test(client + ' isolated skill can resume, review and deliver a job begun by the other client', t => {
    const { run, original } = fixture(t, 'node -v', client === 'codex' ? 'claude-code' : 'codex');
    const folder = mkdtempSync(join(tmpdir(), 'single skill-'));
    t.after(() => rmSync(folder, { recursive: true, force: true }));
    cpSync(join(import.meta.dirname, '../../../../packages', client, 'skills/hands-off'), folder, { recursive: true });
    const job = run('start');
    run('baseline');
    run('plan', plan(task('one')));
    run('hold one', { question: 'What text?' });
    const resume = (action, data) => run(action, data, null, original, join(folder, 'assets/job.mjs'));
    resume('answer one', { answer: 'one', brief: 'Write one to one.txt' });
    const worker = resume('dispatch').tasks[0];
    const brief = readFileSync(worker.file, 'utf8');
    assert.match(brief, /Write one to one.txt/);
    assert.ok(brief.includes(job.path));
    write(job.path, 'one.txt', 'one');
    resume('close one');
    const request = resume('review');
    const observed = readFileSync(join(request.path, 'one.txt'), 'utf8');
    const result = resume('verdict', { head: request.head, revision: request.revision,
      verdict: 'pass', evidence: 'The file has the requested name and contents.',
      checks: [{ criterion: request.spec, source: 'user', quote: request.requests[0], command: 'cat one.txt', expected: 'one', observed, verdict: 'pass' }] });
    assert.equal(result.status, 'verified');
    assert.equal(observed, 'one');
  });
}
