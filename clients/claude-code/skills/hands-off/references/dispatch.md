# Fresh context

- **Launch.** Start a fresh general-purpose agent without conversation history for each implementation or review. Pass only the inputs for its role. No registered role is required.
- **Model.** The one of its role, below.
- **Keep** its identifier until its task is integrated.
- **Return a defect** to that same agent with `SendMessage`.
- **Before a hold** stop it with `TaskStop`, or wait for its report if that tool is missing.
- **In a new session** the agents of an earlier one may be out of reach.
- **Before starting another** wait until files in the job worktree stop changing.
