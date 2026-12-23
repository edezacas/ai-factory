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

These are the defaults. A line for the same role in an `ai-factory-models.md` among the rules of the project or the user replaces the default, and the project's wins. What the user asks for in the request wins over every line.
