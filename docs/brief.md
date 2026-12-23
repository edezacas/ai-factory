# Brief

What is being built. Each decision and its reason is a record in `docs/decisions/`, how each piece works is in its own file, what the design relies on in Claude Code is in `clients/claude-code/NOTES.md`, and the figures behind the decisions are in `docs/measurements.md`.

## Problems to solve

1. From a prompt, find out everything really needed.
2. Define a spec that tells the agent what we want to achieve.
3. Plans too big for one session: split them into small tasks.
4. Tests independent of the implementation, not written just to match it.
5. A document with what matters and the code does not show.
6. All of it under good practice: clean code, only necessary comments, maintainable and readable code, architecture fitted to the context, no over-engineering.

## Ways to work

- **Hands-on (phase 1)** is for a limited AI quota. The developer works with the agent in one session and there is no orchestrator. The agent discovers each skill by its description: `ask-me` when something is undecided, `code-design` and `tdd` when writing code, and `write-why` when the work is finished and verified, while the agent that did it still has the context.
- **Orchestrated (phase 2)** is an ordered way to do any task with agents, large or small, for a quota that can pay for it. The developer invokes `delegate` by name. The session plans, delegates each stage to a subagent, reviews and stops at checkpoints, and the phase 1 skills work inside the subagents.
- **[Hands-off](hands-off.md) (experimental)** gives the agent more independence. It takes a prompt through investigation, implementation and verification with no approval checkpoints, while the developer sets the goal and makes the important decisions. Each job runs in its own Git worktree. The agent implements one task at a time and has the result verified independently.

## Phases and stop criteria

1. Hands-on: the skills, each discovered on its own, in a single session. Built.
2. Orchestrated: `delegate`, the implementer, the scripts, the verifier and `tune`. Built.
   The [hands-off](hands-off.md) packages pass offline tests. Live runs on Claude Code cover a small, a medium and a large task. Codex is untested. The next steps are in [PLAN.md](../PLAN.md).
3. If work must start or continue outside a client session, or coordination exceeds the client's capabilities, explore a minimal TypeScript orchestrator, a state machine and files. The GitHub trigger is in [ideas.md](ideas.md). Later, if data justifies it, a structured ledger with context slices per role, a stable prefix for prompt caching and a model per phase.

## References (use as ideas, do not copy)

- https://github.com/edezacas/agent-skills: `tdd`, `code-design`, `decision-records`, and the eval runner.
- https://devexpert.io/blog/harness-engineering (Leiva): the six pieces of a harness, scripts over text for what admits no exception, grow only on a repeated failure, remove layers that stop paying.
- https://www.anthropic.com/research/effective-harnesses-for-long-running-agents: `init.sh`, progress file, one feature per session, the session start routine, end-to-end checks.
- Anthropic's *Components of agent memory* (2026-11-06): telling an agent to read its memory before answering roughly doubled a model's score, though it measured an agent's own notes, not a repo's records.
- https://github.com/eferro/skill-factory: ideas for most of the skills.
