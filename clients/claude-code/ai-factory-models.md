# Models

- implementer: sonnet medium
- verifier: inherit

Each line is a role, its model and an optional reasoning effort, such as `opus high`. Pass them as `model` and `effort` on every launch of that role. For `inherit` omit `model`, so the role runs on the session's.

These are the defaults. A line for the same role in an `ai-factory-models.md` among the rules of the project or the user replaces the default, and the project's wins. What the user asks for in the request wins over every line.
