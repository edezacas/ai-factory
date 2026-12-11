# Codex CLI dispatch

Resolve scripts and templates relative to the installed delegate SKILL.md. Use the ai-factory companion skills from the same package.

For each stage spawn a fresh child with the agent type `ai-factory-implementer`, no conversation history (`fork_turns: "none"`), and the task file path. For verification use a fresh `ai-factory-verifier` with the plan path and starting Git commit. Launch it only at the user's request. The role instructions already include its required skills. Both agents inherit the parent sandbox and approval policy.

Retain the implementer identifier until the stage closes. Resume that same child with the failed gate or scope output and any user authorization specific to the correction. If it reports that it cannot safely correct the failure, stop and ask the user. Leave the correction to the implementer.

Use the registered agent types marked ai-factory {{version}} in their descriptions. If a role is missing or its advertised version differs, ask the user to run `node scripts/codex.mjs install` from the matching ai-factory checkout and open a fresh session.
