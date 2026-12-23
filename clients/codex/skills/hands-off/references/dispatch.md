# Fresh context

- **Launch.** Use `spawn_agent` with the default agent and `fork_turns: "none"` for each implementation or review. Pass only the inputs for its role. No registered role is required.
- **Model.** The one of its role, below.
- **Keep** its identifier until its task is integrated.
- **Return a defect** to that same agent with `followup_task`.
- **Before a hold** interrupt it, or wait for its report if you cannot.
- **In a new session** the agents of an earlier one may be out of reach.
- **Before starting another** wait until files in the job worktree stop changing.
