# Models

- implementer: gpt-6.2-sol medium
- verifier: gpt-6.2-sol high

Each line is a role, its model and an optional reasoning effort. Pass them to `spawn_agent` as `model` and `reasoning_effort` on every launch of that role. For `inherit` omit `model`, and without an effort omit `reasoning_effort`, so Codex applies its defaults.

These are the defaults. A line for the same role in the `AGENTS.md` of the project or the user replaces the default, and the project's wins. What the user asks for in the request wins over every line.
