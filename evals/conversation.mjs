// Compile the case before starting any clients. Only the selected texts reach stdin.
export function conversationFor({ conversation, replies, process = [] }) {
  if (conversation === undefined) return null;
  const { maxTurns, answers, questions } = conversation;
  const known = id => typeof id === 'string' && id.length > 0 && Object.hasOwn(answers, id);
  const review = ['checkpoint', 'correction', 'finish'];
  if (replies !== undefined || !Number.isSafeInteger(maxTurns) || maxTurns < 1 ||
      !answers || !Array.isArray(questions) || !questions.length) {
    throw new Error('A conversation needs maxTurns, answers and questions, and excludes fixed replies');
  }
  for (const [id, { kind, text, committed, after = [] }] of Object.entries(answers)) {
    if (!known(id) || !['proposal', 'decision', ...review].includes(kind) ||
        typeof text !== 'string' || !text.trim() || !Array.isArray(after) || !after.every(known) ||
        ((review.includes(kind) || committed !== undefined) && (typeof committed !== 'string' || !committed.trim()))) {
      throw new Error('Invalid conversation answer: ' + id);
    }
  }
  for (const { answer, reply } of process) {
    if (answer !== undefined && (!known(answer) || reply !== undefined)) {
      throw new Error('Invalid conversation process answer: ' + answer);
    }
  }
  const routes = questions.map(({ match, send }) => {
    if (typeof match !== 'string' || !match.trim() || !Array.isArray(send) || !send.length || !send.every(known)) {
      throw new Error('Invalid conversation question: ' + match);
    }
    return { pattern: new RegExp('^(?:' + match + ')$', 'iu'), send };
  });

  return turns => {
    const last = turns.at(-1);
    const requested = new Set();
    const stop = reason => ({ routing: { reason, turn: turns.length } });
    // Match whole questions only. An unknown part cancels the entire reply.
    for (const [, part] of last.response.matchAll(/([^?\n]*)\?/g)) {
      const question = part.trim().replace(/^(?:[-*]|\d+[.)])\s+/, '');
      const matches = routes.filter(r => r.pattern.test(question));
      if (matches.length !== 1) return stop(matches.length ? 'ambiguous' : 'unmatched');
      for (const id of matches[0].send) requested.add(id);
    }
    if (!requested.size) return {};
    if (turns.length >= maxTurns) return stop('limit');

    const sent = new Set(turns.flatMap(t => t.answers?.map(a => a.id) ?? []));
    const reply = [];
    for (const id of requested) {
      const { kind, text, committed, after = [] } = answers[id];
      if (['checkpoint', 'finish'].includes(kind) && (requested.size !== 1 || last.dirty?.length !== 0)) {
        return stop('state');
      }
      if (!after.every(key => sent.has(key))) return stop('state');
      if (committed && !turns.some(t => t.commits.some(c =>
        last.history.includes(c.id) && c.paths.includes(committed)))) return stop('state');
      reply.push({ id, kind, text });
    }
    return { input: reply.map(a => a.text).join('\n'), answers: reply };
  };
}
