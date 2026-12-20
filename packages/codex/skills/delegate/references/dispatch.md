# Codex CLI dispatch

Resolve all paths below, scripts and templates relative to the directory containing the installed delegate SKILL.md. Use companion skills from the same package.

Spawn a fresh child with no conversation history (`fork_turns: "none"`) for each stage. Launch a verifier only at the user's request. Both inherit the parent sandbox and approval policy.

Pass the listed fields directly to `spawn_agent`. Omit `model` or `reasoning_effort` when absent from the role’s options so Codex applies its defaults. Follow explicit user or project `AGENTS.md` overrides for each role.

| Role | Packaged instructions | Task input | Spawn options |
| --- | --- | --- | --- |
| `ai-factory-implementer` | `../../agents/ai-factory-implementer.toml` | Task file path | `{"reasoning_effort":"low"}` |
| `ai-factory-verifier` | `../../agents/ai-factory-verifier.toml` | Plan path and starting Git commit | Omit both fields |

Use agent type `default`. Give the child only the task input and this instruction, substituting the absolute path for its role: "Read <role file> first and follow its complete developer_instructions, including the embedded skills. Stop and report if you cannot read it."

Retain the implementer identifier until the stage closes. Resume that same child with the failed gate or scope output and any user authorization specific to the correction. In a new session without that child, launch a fresh implementer with the updated task path. If it reports that it cannot safely correct the failure, stop and ask the user. Leave the correction to the implementer.
