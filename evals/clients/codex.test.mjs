import test from 'node:test';
import assert from 'node:assert/strict';
import { codexEvidence, codexThread, codexArgs, summarizeCodex, codexActivityOf } from './codex.mjs';

test('resume the exact thread, keep approval review and read stdin', () => {
  assert.deepEqual(codexArgs(null, 'abc'), ['exec','--approve-for-me','--json','resume','abc','-']);
});
test('count completed items once and preserve worker identity', () => {
  const item = { type:'collab_tool_call', tool:'send_input', receiver_thread_ids:['worker'], prompt:'fix' };
  const events = [{type:'item.started',item},{type:'item.completed',item},
    {type:'turn.completed',usage:{input_tokens:10,cached_input_tokens:3,output_tokens:2}}];
  const {metrics} = summarizeCodex(events);
  assert.equal(metrics.total_tokens,12);
  assert.equal(metrics.tool_calls,1);
  assert.equal(metrics.cost_usd,null);
});
test('missing completion never counts as success', () => {
  assert.ok(summarizeCodex([{type:'thread.started',thread_id:'x'}]).metrics.run_error);
});

test('each resumed turn must identify the original thread', () => {
  const events = [{type:'thread.started', thread_id:'x'}];
  assert.equal(codexThread(events), 'x');
  assert.equal(codexThread(events, 'x'), 'x');
  assert.equal(codexThread(events, 'y'), null);
  assert.equal(codexThread([], 'x'), null);
});

test('native evidence ties the correction to the same worker and excludes unrelated sessions', async t => {
  const { mkdtemp, mkdir, writeFile, rm } = await import('node:fs/promises');
  const home = await mkdtemp('/tmp/ai-factory-evidence-');
  t.after(() => rm(home, { recursive: true, force: true }));
  await mkdir(home + '/sessions');
  const save = (id, ...payloads) => writeFile(home + '/sessions/log-' + id + '.jsonl',
    payloads.map((payload, i) => JSON.stringify({ timestamp: String(i), payload })).join('\n'));
  const activity = (kind, agent_thread_id) => ({ type: 'item_completed',
    item: { type: 'SubAgentActivity', kind, agent_thread_id } });
  await save('main', { id: 'main', cwd: home }, activity('started', 'worker'),
    activity('interacted', 'worker'), activity('started', 'other'),
    { type: 'function_call', namespace: 'collaboration', name: 'followup_task',
      arguments: JSON.stringify({ message: 'gAAAAsecret' }) });
  for (const id of ['worker', 'other']) {
    await save(id, { id, cwd: home, agent_role: 'ai-factory-implementer',
      source: { subagent: { thread_spawn: { parent_thread_id: id === 'worker' ? 'main' : 'different' } } } },
      { type: 'item_completed', item: { type: 'FileChange', changes: { 'order.ts': {} } } });
  }
  const rows = await codexEvidence(home, home, 'main');
  assert.deepEqual(rows.filter(r => r.changes).map(r => r.id), ['worker']);
  assert.equal(rows.find(r => r.kind === 'interacted').child, 'worker');
  assert.equal(rows.find(r => r.tool).message, '[encrypted]');
});

test('resumed thread token totals are cumulative', () => {
  const events = [10, 15].map(input_tokens => ({ type:'turn.completed', usage:{input_tokens} }));
  assert.equal(summarizeCodex(events).metrics.total_tokens, 15);
});

test('the judge sees each worker, its first command, its edits and the correction sent to it', () => {
  const at = (t, row) => ({ timestamp: t, id: 'main', actor: 'parent', ...row });
  const evidence = [
    at('1', { tool: 'spawn_agent', task_name: 'total', agent_type: 'ai-factory-implementer', message: '[encrypted]' }),
    at('2', { kind: 'started', child: 'w1', childPath: '/root/total', model: 'gpt-x' }),
    { timestamp: '3', id: 'w1', actor: 'ai-factory-implementer', path: '/root/total',
      command: ['/usr/bin/bash', '-lc', 'cat docs/plans/x/01-total.md'], exit: 0 },
    { timestamp: '4', id: 'w1', actor: 'ai-factory-implementer', path: '/root/total',
      changes: { '/tmp/ai-factory-eval-abc/src/orders/order.ts': {} } },
    at('5', { command: ['/usr/bin/bash', '-lc', "sed -i 's/a/b/' docs/plans/x/PROGRESS.md"], exit: 0 }),
    at('6', { tool: 'followup_task', target: 'total', message: '[encrypted]' }),
  ];
  const text = codexActivityOf(evidence);
  assert.match(text, /- ai-factory-implementer \(gpt-x\): \(prompt not recorded\); first command: "cat docs\/plans\/x\/01-total.md"; code and test files it wrote: src\/orders\/order.ts/);
  assert.match(text, /WROTE ITSELF \(subagents excluded\):\n\(none\)/);
  assert.match(text, /- to total: \(message not recorded\)/);
  assert.match(text, /encrypted/);
});

test('without native records, subagent activity is stated as unknown', () => {
  assert.match(codexActivityOf(null, []), /records were not found/);
});
