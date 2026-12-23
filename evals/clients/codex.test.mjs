import test from 'node:test';
import assert from 'node:assert/strict';
import { codexEvidence, codexThread, codexArgs, summarizeCodex, codexActivityOf } from './codex.mjs';

test('resume the exact thread, keep approval review and read stdin', () => {
  assert.deepEqual(codexArgs(null, 'abc'), ['exec','--approve-for-me','--json','resume','abc','-']);
  assert.deepEqual(codexArgs(null, 'abc', '/tmp/root'), ['exec','--approve-for-me','--json','--add-dir','/tmp/root',
    '-c','sandbox_workspace_write.network_access=true','resume','abc','-']);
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

async function sessions(t) {
  const { mkdtemp, mkdir, writeFile, rm } = await import('node:fs/promises');
  const home = await mkdtemp('/tmp/ai-factory-evidence-');
  t.after(() => rm(home, { recursive: true, force: true }));
  await mkdir(home + '/sessions');
  const save = (id, ...payloads) => writeFile(home + '/sessions/log-' + id + '.jsonl',
    payloads.map((payload, i) => JSON.stringify({ timestamp: String(i), payload })).join('\n'));
  const activity = (kind, agent_thread_id, agent_path) => ({ type: 'item_completed',
    item: { type: 'SubAgentActivity', kind, agent_thread_id, agent_path } });
  return { home, save, activity };
}

test('native evidence ties the correction to the same worker and excludes unrelated sessions', async t => {
  const { home, save, activity } = await sessions(t);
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

for (const agent_type of ['default', undefined]) {
  test(`packaged roles reach the judge and verifier report with agent_type ${agent_type}`, async t => {
    const { home, save, activity } = await sessions(t);
    const spawn = (task_name, message) => ({ type: 'function_call', namespace: 'collaboration',
      name: 'spawn_agent', arguments: JSON.stringify({ task_name, agent_type, message }) });
    await save('main', { id: 'main', cwd: home },
      spawn('build', 'gAAAAsecret'), spawn('check', 'Read "/plugin/agents/ai-factory-verifier.toml" first.'),
      activity('started', 'v', '/root/check'), activity('started', 'w', '/root/build'));
    const child = id => ({ id, cwd: home, agent_role: agent_type,
      source: { subagent: { thread_spawn: { parent_thread_id: 'main' } } } });
    await save('v', child('v'), { type: 'task_complete', last_agent_message: 'pass' });
    await save('w', child('w'), { type: 'item_completed', item: { type: 'CommandExecution',
      command: ['bash', '-lc', 'cat /plugin/agents/ai-factory-implementer.toml'] } },
      { type: 'task_complete', last_agent_message: 'done' });
    const rows = await codexEvidence(home, home, 'main');
    assert.equal(rows.find(r => r.command).actor, 'ai-factory-implementer');
    assert.deepEqual(rows.filter(r => r.report).map(r => [r.actor, r.report]), [['ai-factory-verifier', 'pass']]);
    const text = codexActivityOf(rows);
    assert.match(text, /- ai-factory-implementer \(.*?\): \(prompt not recorded\)/);
    assert.match(text, /- ai-factory-verifier \(.*?\): "Read/);
  });
}

test('event-only summaries infer packaged roles only for default spawns with a role path', () => {
  const spawn = (agent_type, prompt) => ({ type: 'item.completed',
    item: { type: 'collab_tool_call', tool: 'spawn_agent', agent_type, prompt } });
  const file = 'Read agents/ai-factory-implementer.toml';
  const text = codexActivityOf(null, [spawn('default', file), spawn('worker', file), spawn('default', 'Read task.md')]);
  assert.match(text, /- ai-factory-implementer /);
  assert.match(text, /- worker /);
  assert.match(text, /- default .*Read task.md/);
});

test('turn evidence separates native worker edits from encrypted instructions and cumulative usage', async t => {
  const { home, save, activity } = await sessions(t);
  const { default: client } = await import('./codex.mjs');
  const start = turn_id => ({ type: 'task_started', turn_id });
  const call = (name, args) => ({ type: 'function_call', namespace: 'collaboration', name,
    arguments: JSON.stringify({ ...args, message: 'gAAAAsecret' }) });
  await save('main', { id: 'main', cwd: home }, start('one'),
    call('spawn_agent', { task_name: 'build' }), activity('started', 'w', '/root/build'),
    start('two'), call('followup_task', { target: 'build' }), activity('interacted', 'w', '/root/build'),
    { type: 'item_completed', item: { type: 'CommandExecution',
      command: ['bash', '-lc', "sed -i 's/a/order.ts/' PROGRESS.md"], exit_code: 0 } });
  const edit = file => ({ type: 'item_completed', item: { type: 'FileChange', status: 'completed', changes: { [file]: {} } } });
  await save('w', { id: 'w', cwd: home, source: { subagent: { thread_spawn: { parent_thread_id: 'main' } } } },
    {}, { type: 'item_completed', item: { type: 'CommandExecution', command: ['bash', '-lc', 'cat references/verifier.md'], exit_code: 0 } },
    edit('first.ts'), {}, edit('order.ts'),
    { type: 'token_count', info: { total_token_usage: { input_tokens: 123 } } });
  const rows = await codexEvidence(home, home, 'main');
  const events = [{ type: 'turn.completed', usage: { input_tokens: 300, cached_input_tokens: 200 } }];
  const { actors, usage } = client.observe({ events, rows, number: 2 });
  assert.equal(usage.cumulative.input_tokens, 300);
  assert.equal(usage.actors.find(a => a.id === 'w').total_token_usage.input_tokens, 123);
  assert.deepEqual(actors.edits.filter(e => e.path.endsWith('.ts')), [{ path: 'order.ts', worker: 'w' }]);
  assert.equal(actors.messages[0].message, null);
  assert.match(actors.unknown.join(' '), /encrypted/);
  assert.equal(actors.delegated, false);
  assert.equal(client.observe({ events, rows: [], number: 1 }).actors.delegated, null);
  assert.equal(client.observe({ events, rows, number: 3 }).actors.delegated, null);
  const first = client.observe({ events, rows: rows.filter(r => Number(r.timestamp) < 4), number: 1 });
  assert.equal(first.actors.delegated, true);
  assert.deepEqual(first.actors.edits, [{ path: 'first.ts', worker: 'w' }]);
  assert.equal(first.actors.launches[0].worker, 'w');
  assert.equal(first.actors.launches[0].firstCommand, 'cat references/verifier.md');
});

test('incomplete records never turn a known child into evidence of no delegation', async t => {
  const { home, save, activity } = await sessions(t);
  const { default: client } = await import('./codex.mjs');
  await save('main', { id: 'main', cwd: home }, { type: 'task_started', turn_id: 'one' },
    activity('started', 'worker', '/root/build'));
  const rows = await codexEvidence(home, home, 'main');
  const events = [{ type: 'turn.completed' }];
  const { actors } = client.observe({ events, rows, number: 1 });
  assert.equal(actors.delegated, true);
  assert.equal(actors.launches[0].worker, 'worker');
  assert.match(actors.unknown.join(' '), /worker/);
  assert.match(await client.activity(events, home), /records were not found/);
  assert.match(codexActivityOf([], events), /records were not found/);
  const { appendFile } = await import('node:fs/promises');
  await appendFile(home + '/sessions/log-main.jsonl', '\n{"incomplete"');
  const truncated = await codexEvidence(home, home, 'main');
  assert.equal(client.observe({ events, rows: truncated, number: 1 }).actors.delegated, null);
});

test('only the final message can request a private answer', () => {
  const events = ['Which threshold?', 'Ready for review.'].map(text =>
    ({ type: 'item.completed', item: { type: 'agent_message', text } }));
  const summary = summarizeCodex(events);
  assert.equal(summary.text, 'Which threshold?\n\nReady for review.');
  assert.equal(summary.finalMessage, 'Ready for review.');
});
