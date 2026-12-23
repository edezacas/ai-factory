# Models

- implementer: sonnet medium
- verifier: inherit

Each line is a role, its model and an optional reasoning effort, such as `opus high`. Pass them as `model` and `effort` on every launch of that role. For `inherit` omit `model`, so the role runs on the session's.

These are the defaults. The user can replace the line of a role for every project in `~/.claude/rules/ai-factory-models.md`, or for one project in its `.claude/rules/ai-factory-models.md`, which wins. What the user asks for in the request wins over every line.
