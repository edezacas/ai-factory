# What the design relies on in Claude Code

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
