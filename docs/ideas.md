# Ideas waiting for a condition

None of these is work to do. Each waits for its condition, and when it is met it becomes a step in `PLAN.md`. An idea is deleted when it is built or its reason no longer holds.

## delegate

- **Running the gate steps in parallel**, if closing a stage is still a substantial wait, although only the steps of the changed paths run. They compete for the CPU, which could make tests fail at random.
- **Scripts without a permission prompt outside auto mode**, if a real run in another mode is slowed by the prompts. A plugin cannot ship permission rules, so the likely way is a `bin/` folder in the plugin plus an allow rule the user adds once. The implementer's gate commands would still prompt.
- **A `SubagentStop` hook running the scripts**, if a run shows the main session skipping them.
- **A JSON feature list as the source of state**, if a run shows the model corrupting `PLAN.md` or `PROGRESS.md`.
- **A tester that never sees the implementation**, if tests appear written after the code. It forces the interface to be fixed before the code, which pulls against `code-design`.
- **Haiku for code**, if a task shows that delegating and reviewing it costs less than Sonnet.
- **A worktree per work**, the first time the user needs to work in the repo while `delegate` runs, or to run two works at once. Plain `git worktree add` in a sibling folder.
- **`Explore` returning code fragments instead of only locations**, if a real work shows the main session's cost before the plan dominating while no implementer explores beyond its task file.
- **A rule on what the main session may touch when it tries the tests**, if it commits its own edit of code or a test again, in an eval or a real work. Seen once, in case 1 on 0.17.0. Seeding an error and restoring it is useful and stays.
- **Shorter reports from the implementer**, if a larger scenario shows them weighing on the main session. They were 1 to 3 % of its context in the small ones.

## Verifier

- **Measuring it on a large change**, with the customer-accounts reference and its 15 mutants, or on a failure that only running reveals, if it passes a real change that later proves wrong.
- **A model other than the author's in a hands-on session**, if a verification by the author's own model passes what another model catches.
- **A hook that blocks writes from its shell**, the first time it leaves the tree changed, which its report shows. A deny rule is not a boundary.
- **`passing` and `accepted` as separate states**, if its verdict has to be stored between sessions.

## Hands-off

The workflow is [paused](decisions/hands-off/paused.md) on the `hands-off` branch. The other ideas of this section wait for it to resume.

- **Resuming [hands-off](hands-off.md)**, if a task that does not fit in one session goes wrong in a plain session or costs more there. Measure that first with a scenario in the evals, against a plain session and `delegate`. Then come the Codex runs, a case where the verifier rejects a rule that nobody settled, live cases with several dependent tasks and a new plugin version. The weak tests that agents write for a settled rounding rule are a known limit. The state of the work is in [PROGRESS.md](../PROGRESS.md).
- **Parallel tasks**, if a live measurement of the serial mode shows independent tasks waiting long enough to outweigh a second gate per task and a dependency install per worktree. It was built on 2026-12-21 and removed on 2026-12-22 without ever running on a real client. Bring it back with one model, where each task works in its own worktree, the job worktree stays clean, integration uses `cherry-pick --no-commit` plus the checked commit, and a failure resets the job worktree and returns the task to its own. As in pstack's feature playbook, keep coupled work with one owner and run in parallel only tasks with independent outputs.
- **A verification recipe per project**, if live runs show the verifier improvising how to start or drive the app, or returning `cannot verify` for lack of a way in. pstack's `create-verification-skill` writes one with launch, a health check, driving the real surface, evidence and cleanup. Here it would be a file the verifier reads or writes in the project, never a skill that names another.
- **An explicit model per role**, if a live cost measurement shows implementers on the session's model costing more than the quality they add. pstack sets a model and effort for each role, and `delegate` already runs its implementer on Sonnet.
- **A verifier that records its own verdict**, if a live run shows the coordinator editing, filtering or retrying verdicts until one passes. pstack separates the one who wants green from the one who signs. Running `job.mjs verdict` from the verifier would keep the coordinator out of the channel.

## Skills and records

- **`write-why` adding one line to `AGENTS.md` that points to the records folder**, if agents miss a recorded decision twice, in a real project or in an eval like `write-why` case 8. A script or hook only if the line fails too.
- **Rewriting records that a change contradicts, or a periodic pass that finds stale ones**, if stale records show up in use. It can live in `tune` or in its own skill.
- **A `tune` pass over the logs of several projects**, which could tell a kit failure from a project one with evidence, when a second project has a log of at least ten stages and two projects log the same failure. The smallest form gives `tune` the paths of the logs and changes no script.
- **A `tidy` skill**, if the agent is seen leaving code dirty after green, and only after trying `/simplify` and a stronger Refactor step in `tdd`.

## Evals

- **More recovery cases for `delegate`**, when a change touches what they cover. They are resuming right after the plan commit or at a waiting checkpoint, a file outside the task, a failing base, and a fixture with two areas for selective gates and late failures.
- **The Codex baseline of cases 25 to 27**, when `delegate` is next used or changed for Codex. Update the plugin in a clean `CODEX_HOME` first, because the default profile loads unrelated plugins, skills and hooks.
- **A rule for comparing yes or no results**, before a decision depends on such a difference between two versions. Agree it with the user.
- **Token budgets per evaluation mode**, if the cost of routine runs becomes a problem.
- **Test examples that tell two rounding rules apart**, if a real work ships a wrong rule that its own tests accepted. In the discount cases the agent's examples often give the same amount under both rules.

## The kit

- **Another client such as Antigravity CLI, Pi or OpenCode**, when a real project uses it. Exercise its installation, fresh workers, corrections and checkpoints with the two-area workflow in `docs/measurements.md`.
- **A GitHub trigger for [hands-off](hands-off.md)**, if work needs to start or resume without an active client session. Take the request from an issue, exchange decisions in its comments and return a pull request, never a merge.
