# Codex CLI dispatch

Resolve all paths below, scripts and templates relative to the directory containing the installed delegate SKILL.md. Use companion skills from the same package.

Spawn a fresh child with no conversation history (`fork_turns: "none"`) for each stage. Launch a verifier only at the user's request. Both inherit the parent sandbox and approval policy.

Launch each role on its model below.

| Role | Packaged instructions | Task input |
| --- | --- | --- |
| `ai-factory-implementer` | `../../agents/ai-factory-implementer.toml` | Task file path |
| `ai-factory-verifier` | `../../agents/ai-factory-verifier.toml` | Plan path and starting Git commit |

Use agent type `default`. Give the child only the task input and this instruction, substituting the absolute path for its role: "Read <role file> first and follow its complete developer_instructions, including the embedded skills. Stop and report if you cannot read it."

Retain the implementer identifier until the stage closes. Resume that same child with the failed gate or scope output and any user authorization specific to the correction. In a new session without that child, launch a fresh implementer with the updated task path. If it reports that it cannot safely correct the failure, stop and ask the user. Leave the correction to the implementer.

# Models

- implementer: gpt-6.2-sol medium
- verifier: gpt-6.2-sol high

Each line is a role, its model and an optional reasoning effort. Pass them to `spawn_agent` as `model` and `reasoning_effort` on every launch of that role. For `inherit` omit `model`, and without an effort omit `reasoning_effort`, so Codex applies its defaults.

These are the defaults. The user can replace the line of a role for every project in `~/.codex/AGENTS.md`, or for one project in the `AGENTS.md` at its root, which wins. What the user asks for in the request wins over every line.
