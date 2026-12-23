# Fresh context

- **Launch.** Start a fresh general-purpose agent without conversation history for each implementation or review. Pass only the inputs for its role. No registered role is required.
- **Model.** The one of its role, below.
- **Keep** its identifier until its task is integrated.
- **Return a defect** to that same agent with `SendMessage`.
- **Before a hold** stop it with `TaskStop`, or wait for its report if that tool is missing.
- **In a new session** the agents of an earlier one may be out of reach.
- **Before starting another** wait until files in the job worktree stop changing.

# Models

- implementer: sonnet medium
- verifier: inherit

Each line is a role, its model and an optional reasoning effort, such as `opus high`. Pass them as `model` and `effort` on every launch of that role. For `inherit` omit `model`, so the role runs on the session's.

These are the defaults. The user can replace the line of a role for every project in `~/.claude/rules/ai-factory-models.md`, or for one project in its `.claude/rules/ai-factory-models.md`, which wins. What the user asks for in the request wins over every line.
