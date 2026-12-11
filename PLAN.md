# ai-factory: what is left

Only work still to do. What is built and why is in `docs/brief.md`, results are in `docs/measurements.md`, and finished work is in git history. An item is deleted when it is done.

## Next

- Measure the implementer's narrower final pass over about ten real stages on `delegate` 0.14.0. Check each task file against the commands the implementer ran, and compare implementer time, closing time and failed closes per stage with the baseline under "Before the narrower final pass" in `docs/measurements.md`. `tune` counts each failed gate for a task as a round. Revert the change if the failed closes it causes and their extra rounds take more time than it saves.

Any other item comes from a failure in real work or from a condition below.

## Only if its condition is met

### delegate

- **Scripts without a permission prompt outside auto mode**, if a real run in another mode is slowed by the prompts. A plugin cannot ship permission rules, and `allowed-tools` in the skill lapses at the user's next message. The way is a `bin/` folder in the plugin, which gives the scripts fixed names, plus an allow rule the user adds once. The skill would then call the script alone, one more call per stage, because every part of a compound command needs its own permission. The implementer's gate commands would still prompt.
- **Choosing which gate steps `stage.mjs` runs at an ordinary close**, if closing is still a substantial wait in a project with several suites once the narrower pass is measured. The full gate still runs at every checkpoint and at the close of the work, and a task file with no selection means the full gate. The log has to name the steps that ran, the brief stops saying that a committed stage has passed the full gate, and the eval needs a fixture with separate suites.
- **A session bootstrap header in `PROGRESS.md`**, if a real session fails to resume from it.
- **A `SubagentStop` hook running the scripts**, if a run shows the main session skipping them.
- **A JSON feature list as the source of state**, if a run shows the model corrupting `PLAN.md` or `PROGRESS.md`.
- **Holding a stage whose report carries a behaviour the implementer chose**, if a real work commits such a choice without the user being asked. The place for it is `delegate`'s review step, not the implementer.
- **A tester that never sees the implementation**, if tests appear written after the code. It forces the interface to be fixed before the code, which pulls against `code-design`.
- **Haiku for code**, if a task shows that delegating and reviewing it costs less than Sonnet.
- **An advisor before stopping**, if in two stages the stop after two failed rounds is resolved by an answer that was not the user's decision to make. Try Claude Code's own advisor first, which is experimental and needs the Anthropic API.
- **A worktree per work**, the first time the user needs to work in the repo while `delegate` runs, or to run two works at once. Plain `git worktree add` in a sibling folder.
- **`Explore` returning code fragments instead of only locations**, if a real work shows the main session's cost before the plan dominating while no implementer explores beyond its task file.

### Verifier

- **What `delegate` does with a `fail` verdict**, if a failed verification is twice fixed outside the flow or approved as it is. The report already names the criterion, the file and the line, so it can go to the implementer as it is, under the same limit of two rounds.
- **Measuring it on a large change**, with the customer-accounts reference and its 15 mutants, or on a failure that only running reveals, if it passes a real change that later proves wrong.
- **A model other than the author's in a hands-on session**, if a verification by the author's own model passes what another model catches.
- **A hook that blocks writes from its shell**, the first time it leaves the tree changed, which its report shows. A deny rule is not a boundary.
- **`passing` and `accepted` as separate states**, if its verdict has to be stored between sessions.

### Skills and records

- **`write-why` adding one line to `AGENTS.md` that points to the records folder**, if agents miss a recorded decision twice, in a real project or in an eval like `write-why` case 8. A script or hook only if the line fails too.
- **Rewriting records that a change contradicts, or a periodic pass that finds stale ones**, if stale records show up in use. It can live in `tune` or in its own skill.
- **A `tune` pass over the logs of several projects**, which could tell a kit failure from a project one with evidence, when a second project has a log of at least ten stages and two projects log the same failure. The smallest form gives `tune` the paths of the logs and changes no script.
- **A `tidy` skill**, if the agent is seen leaving code dirty after green, and only after trying `/simplify` and a stronger Refactor step in `tdd`.

### The kit

- **A second tool such as pi, OpenCode or Codex**, with its own install, only when a real project works in that tool. The hands-on mode ports with its own agent files. `delegate` needs its delegation rethought per tool, and the fallback that works anywhere is another session given the task file path.
- **An unattended run started from a GitHub issue**, on the conditions of phase 3 in the brief. An agent clarifies, plans, implements and verifies with the kit's skills, and ends in a pull request, never a merge.
  - `ask-me` assumes a user who answers, so the run asks in the issue's comments only what blocks it, and assumes and lists the rest.
  - The correction loop with the verifier becomes required, with a limit of rounds, and at the limit the run comments on the issue and stops.
  - It is not a layer over `delegate`, whose checkpoints end the turn. Parallel stages belong here, each in its own worktree.
- **Tests for `evals/run.mjs`**, if the runner fails again in a way a test would have caught. Its functions would first have to be split from its start-up.
