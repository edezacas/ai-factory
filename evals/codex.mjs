export function codexArgs(model, thread) {
  return ['exec', '--approve-for-me', '--json', ...(model ? ['--model', model] : []),
    ...(thread ? ['resume', thread] : []), '-'];
}

function items(events) {
  return events.filter(e => e.type === 'item.completed').map(e => e.item);
}

export function codexActivity(events) {
  const relevant = items(events).filter(i => ['collab_tool_call','file_change','command_execution'].includes(i.type));
  return ['Codex main thread events. Missing role, model or child activity is unknown. Do not infer success from missing evidence.',
    ...relevant.map(({type, tool, receiver_thread_ids, prompt, changes, command, status}) =>
      JSON.stringify({type, tool, receiver_thread_ids, prompt: prompt?.slice(0,2000),
        paths: changes?.map(c => c.path), command: command?.slice(0,500), status}))].join('\n');
}

export function summarizeCodex(events) {
  const turns = events.filter(e => e.type === 'turn.completed');
  const sum = key => turns.reduce((n,e) => n + (e.usage?.[key] ?? 0), 0);
  const input = sum('input_tokens');
  const output = sum('output_tokens');
  const cached = sum('cached_input_tokens');
  const completed = items(events);
  return {
    text: completed.filter(i => i.type === 'agent_message').map(i => i.text).join('\n\n'),
    metrics: {
      client: 'codex', turns: turns.length, cost_usd: null, skill_read: null,
      tool_calls: completed.filter(i => !['agent_message','reasoning','todo_list'].includes(i.type)).length,
      input_tokens: input - cached, cache_read_tokens: cached, output_tokens: output,
      total_tokens: input + output, cache_hit_rate: input ? cached / input : null,
      run_error: events.find(e => e.type === 'turn.failed')?.error?.message ??
        (!turns.length ? 'Missing turn.completed' : null),
    },
  };
}
