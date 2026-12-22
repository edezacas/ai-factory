# Fresh context

Start a fresh general-purpose agent without conversation history for each implementation or review. Pass only the inputs for its role. No registered role is required.

Keep the agent's identifier until its task is integrated. It reports when it finishes. Return a defect to that same agent with `SendMessage`. Before a hold stop it with `TaskStop`, or wait for its report if that tool is missing. A new session may not reach the agents of an earlier one. If files in the job worktree are still changing, wait before starting another.
