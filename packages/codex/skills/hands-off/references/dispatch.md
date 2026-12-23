# Fresh context

- **Launch.** Use `spawn_agent` with the default agent and `fork_turns: "none"` for each implementation or review. Pass only the inputs for its role. No registered role is required.
- **Model.** The one of its role, below.
- **Keep** its identifier until its task is integrated.
- **Return a defect** to that same agent with `followup_task`.
- **Before a hold** interrupt it, or wait for its report if you cannot.
- **In a new session** the agents of an earlier one may be out of reach.
- **Before starting another** wait until files in the job worktree stop changing.

# Models

- implementer: gpt-6.2-sol medium
- verifier: gpt-6.2-sol high

Each line is a role, its model and an optional reasoning effort. Pass them to `spawn_agent` as `model` and `reasoning_effort` on every launch of that role. For `inherit` omit `model`, and without an effort omit `reasoning_effort`, so Codex applies its defaults.

These are the defaults. The user can replace the line of a role for every project in `~/.codex/AGENTS.md`, or for one project in the `AGENTS.md` at its root, which wins. What the user asks for in the request wins over every line.
