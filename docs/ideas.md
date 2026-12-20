# Ideas waiting for a condition

None of these is work to do. Each waits for its condition, and when it is met it becomes a step in `PLAN.md`. An idea is deleted when it is built or its reason no longer holds.

## delegate

- **Running the gate steps in parallel**, if closing is still a substantial wait with `--affected`. They compete for the CPU, which could make tests fail at random.
- **Scripts without a permission prompt outside auto mode**, if a real run in another mode is slowed by the prompts. A plugin cannot ship permission rules, so the likely way is a `bin/` folder in the plugin plus an allow rule the user adds once. The implementer's gate commands would still prompt.
- **A session bootstrap header in `PROGRESS.md`**, if a real session fails to resume from it.
- **A `SubagentStop` hook running the scripts**, if a run shows the main session skipping them.
- **A JSON feature list as the source of state**, if a run shows the model corrupting `PLAN.md` or `PROGRESS.md`.
- **A tester that never sees the implementation**, if tests appear written after the code. It forces the interface to be fixed before the code, which pulls against `code-design`.
- **Haiku for code**, if a task shows that delegating and reviewing it costs less than Sonnet.
- **An advisor before stopping**, if in two stages the stop after two failed rounds is resolved by an answer that was not the user's decision to make. Try Claude Code's own advisor first, which is experimental and needs the Anthropic API.
- **A worktree per work**, the first time the user needs to work in the repo while `delegate` runs, or to run two works at once. Plain `git worktree add` in a sibling folder.
- **`Explore` returning code fragments instead of only locations**, if a real work shows the main session's cost before the plan dominating while no implementer explores beyond its task file.
- **A rule on what the main session may touch when it tries the tests**, if it commits its own edit of code or a test again, in an eval or a real work. Seen once, in case 1 on 0.17.0. Seeding an error and restoring it is useful and stays.
- **Shorter reports from the implementer**, if a larger scenario shows them weighing on the main session. They were 1 to 3 % of its context in the small ones.

## Verifier

- **What `delegate` does with a `fail` verdict**, if a failed verification is twice fixed outside the flow or approved as it is. The report already names the criterion, the file and the line, so it can go to the implementer as it is, under the same limit of two rounds.
- **Measuring it on a large change**, with the customer-accounts reference and its 15 mutants, or on a failure that only running reveals, if it passes a real change that later proves wrong.
- **A model other than the author's in a hands-on session**, if a verification by the author's own model passes what another model catches.
- **A hook that blocks writes from its shell**, the first time it leaves the tree changed, which its report shows. A deny rule is not a boundary.
- **`passing` and `accepted` as separate states**, if its verdict has to be stored between sessions.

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
- **An unattended run started from a GitHub issue**, on the conditions of phase 3 in the brief. An agent clarifies, plans, implements and verifies with the kit's skills, and ends in a pull request, never a merge.
  - `ask-me` assumes a user who answers, so the run asks in the issue's comments only what blocks it, and assumes and lists the rest.
  - The correction loop with the verifier becomes required, with a limit of rounds, and at the limit the run comments on the issue and stops.
  - It is not a layer over `delegate`, whose checkpoints end the turn. Parallel stages belong here, each in its own worktree.
- **Tests for `evals/run.mjs`**, if the runner fails again in a way a test would have caught. Its functions would first have to be split from its start-up.
