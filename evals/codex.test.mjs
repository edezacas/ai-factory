import test from 'node:test';
import assert from 'node:assert/strict';
import { codexArgs, summarizeCodex, codexActivity } from './codex.mjs';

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
  assert.match(codexActivity(events),/worker/);
});
test('missing completion never counts as success', () => {
  assert.ok(summarizeCodex([{type:'thread.started',thread_id:'x'}]).metrics.run_error);
});
