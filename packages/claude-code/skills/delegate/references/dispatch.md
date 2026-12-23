# Claude Code dispatch

Use the base directory shown when this skill was loaded as the installed skill directory, for scripts and templates. Launch the installed implementer or verifier by its registered name. In the plugin, these are `ai-factory:implementer` and `ai-factory:verifier`. In a project-local installation use the unqualified agent names.

Launch each role on its model below. If nobody changed the implementer's default, use Haiku for renames, formatting, moving files, documentation and fixtures. The registered implementer already carries that default, so if its line says `inherit`, pass the session's model by name. Retain the agent identifier until the stage closes. Return a failure to that same agent. Start a fresh verifier only at the user's request.

# Models

- implementer: sonnet medium
- verifier: inherit

Each line is a role, its model and an optional reasoning effort, such as `opus high`. Pass them as `model` and `effort` on every launch of that role. For `inherit` omit `model`, so the role runs on the session's.

These are the defaults. The user can replace the line of a role for every project in `~/.claude/rules/ai-factory-models.md`, or for one project in its `.claude/rules/ai-factory-models.md`, which wins. What the user asks for in the request wins over every line.
