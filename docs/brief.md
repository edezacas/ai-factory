# Brief

What is being built. Each decision and its reason is a record in `docs/decisions/`, how each piece works is in its own file, and the figures behind the decisions are in `docs/measurements.md`.

## Problems to solve

1. From a prompt, find out everything really needed.
2. Define a spec that tells the agent what we want to achieve.
3. Plans too big for one session: split them into small tasks.
4. Tests independent of the implementation, not written just to match it.
5. A document with what matters and the code does not show.
6. All of it under good practice: clean code, only necessary comments, maintainable and readable code, architecture fitted to the context, no over-engineering.

## Two modes

- **Hands-on (phase 1)** is for a limited AI quota. The developer works with the agent in one session and there is no orchestrator. The agent discovers each skill by its description: `ask-me` when something is undecided, `code-design` and `tdd` when writing code, and `write-why` when the work is finished and verified, while the agent that did it still has the context.
- **Orchestrated (phase 2)** is an ordered way to do any task with agents, large or small, for a quota that can pay for it. The developer invokes `delegate` by name. The session plans, delegates each stage to a subagent, reviews and stops at checkpoints, and the phase 1 skills work inside the subagents.

## Phases and stop criteria

1. Hands-on: the skills, each discovered on its own, in a single session. Built.
2. Orchestrated: `delegate`, the implementer, the scripts, the verifier and `tune`. Built.
3. Only if unattended execution or real parallelism is needed: a minimal TypeScript orchestrator, a state machine and files. The unattended case in mind is a run started from a GitHub issue that ends in a pull request, noted in `docs/ideas.md`. Later, if data justifies it, a structured ledger with context slices per role, a stable prefix for prompt caching and a model per phase.

## What the design relies on in Claude Code

Confirmed in its docs, except the last item.

- The `skills` field in an agent definition injects the full skill at startup. Subagents read `CLAUDE.md` but do not inherit the parent's skills.
- A skill with `disable-model-invocation` cannot be preloaded, so the implementer preloads `tdd` and `code-design`, never `delegate`.
- A subagent receives its own prompt, the delegation message, `CLAUDE.md` and a git status, never the conversation. It can be resumed to ask for adjustments.
- `model` in an agent accepts `sonnet`, `opus`, `haiku`, `fable`, a full model ID or `inherit`, and a model passed at launch wins over it.
- A subagent can launch subagents unless `Agent` is left out of its `tools`.
- Nothing in an agent definition stops the main session from delegating to it on its own. Only the description guides that, and a deny rule on the agent would block the user's request too.
- The hook after each delegation is `SubagentStop` in `settings.json`, matched by agent name. The parent's `stream-json` carries a subagent's tool calls and results.
- In the plugin, skills and agents are namespaced (`/ai-factory:delegate`, `ai-factory:implementer`), `${CLAUDE_SKILL_DIR}` is replaced only in `SKILL.md`, not in a file it references, so `delegate` takes its folder from the base directory shown on load, and users get a change only when `version` in `plugin.json` goes up.
- Seen in a run, not in the docs: an agent file copied during a session is not loaded in that session, and the main session falls back to a `general-purpose` agent on its own model.

## References (use as ideas, do not copy)

- https://github.com/edezacas/agent-skills: `tdd`, `code-design`, `decision-records`, and the eval runner.
- https://devexpert.io/blog/harness-engineering (Leiva): the six pieces of a harness, scripts over text for what admits no exception, grow only on a repeated failure, remove layers that stop paying.
- https://www.anthropic.com/research/effective-harnesses-for-long-running-agents: `init.sh`, progress file, one feature per session, the session start routine, end-to-end checks.
- Anthropic's *Components of agent memory* (2026-11-06): telling an agent to read its memory before answering roughly doubled a model's score, though it measured an agent's own notes, not a repo's records.
- https://github.com/eferro/skill-factory: ideas for most of the skills.
