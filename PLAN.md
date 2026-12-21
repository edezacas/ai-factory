# ai-factory: next steps

Only the next steps. An item is deleted when it is done.

## [Hands-off](docs/hands-off.md)

Resume from [PROGRESS.md](PROGRESS.md). Use the [implementation spec](docs/hands-off/SPEC.md) and [acceptance cases](docs/hands-off.md#acceptance-cases). Read [the eval guide](evals/README.md) before changing or running cases. Add each increment's offline tests to `npm test` and rebuild both packages when their inputs change.

| ID | Depends on | Next change | Evidence to close it |
|---|---|---|---|
| H2 | H1 | Extend the offline fixtures in `skills/productivity/hands-off/evals/` to check original checkout isolation. | Detect a changed index, unstaged content or untracked file even with identical status codes. Accept two independent jobs with intact user edits. |
| H3 | H2 | Adapt `evals/run.mjs` to collect outputs and run hidden checks against the delivered revision in an isolated fixture. | A failing candidate fails even if the original passes. Reject ambiguous or unrelated candidates. No leftover fixture directories. |
| H4 | H1 | Separate reusable checks and checked commits from supervised progress and package them for both workflows. | Installed scripts work in a linked worktree. Existing checkpoint and two-failure tests pass unchanged. |
| H5 | H3, H4 | Create, identify and resume one worktree per job. Resolve state location and baseline policy first. | Two jobs coexist. A fresh client finds the right job and preserves pending decisions, user files and the index. |
| H6 | H5 | Implement explicit invocation, client dispatch and one checked task. Add settled and ambiguous pricing cases. | Both clients ask only for missing business rules, resume after the answer and commit the tested change once. |
| H7 | H6 | Run ready tasks in isolated worktrees with bounded concurrency. | Observe overlap, blocked dependents, a shared resource and single-worker fallback independently. |
| H8 | H7 | Integrate through one writer, recover interruptions and clean up owned worktrees. | Catch a combined regression, handle a conflict and resume after Git advances without duplicating a change or losing local work. |
| H9 | H6 | Connect fresh verification to original intent, correction and bounded retries. | Detect a missing criterion and a seeded defect. Refuse stale verdicts, unverified results and retry resets on resume. |
| H10 | H8, H9 | Verify delivery end to end and update the README and brief. | Run build checks and offline tests, then three runs per case and client. Record [measurements](docs/measurements.md) of missed decisions, interruptions, false passes and recovery before comparing cost and time. Only separated differences count. |

## delegate

- As real work arises, record held decisions, corrections, issues first caught at checkpoints and main-session usage after delegation. In projects with `paths`, measure gate time, steps run and failures caught late. Closing runs only the steps whose paths changed, so reconsider that if late failures cost more than it saves. Track send-backs over project rules and running app reviews. Historical context in [measurements.md](docs/measurements.md) includes 141 s per close and 4 send-backs in 11 stages.
- In projects with slow suites, track failed closes caused by regressions missed before reporting, stages reaching two failed rounds and total stage time. Reconsider the full suite before reporting if those failures cost more than the repeated run.
