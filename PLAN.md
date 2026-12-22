# ai-factory: next steps

Only the next steps. An item is deleted when it is done.

## [Hands-off](docs/hands-off.md)

Resume from [PROGRESS.md](PROGRESS.md). Use the [implementation spec](docs/hands-off/SPEC.md), the [acceptance cases](docs/hands-off.md#acceptance-cases) and the [review of 2026-12-21](docs/hands-off/REVIEW.md), whose finding IDs the steps below cite. Read [the eval guide](evals/README.md) before changing or running cases. Add each increment's offline tests to `npm test`, rebuild both packages when their inputs change and delete each fixed finding from the review.

The review found defects that offline tests missed, and the fixes that had to come before any live run are done.

### H10 — is it worth it

The texts and scripts stay at 0.11.3. In 37 live deliveries of one small task the code was right in 36, and the verifier rejected none, not even the wrong one. No run has compared the skill with Sonnet alone.

- Run the comparison on Claude Code with Sonnet, three runs per case: case 7, order management with `hands-off`, against case 8, the same notes without it, and case 9, the open rounding rule without it, against the runs of case 2 already recorded.
- Decide by the result. If `hands-off` asks more often when a rule is missing, or delivers fewer errors, go on to Codex. If the results match and it costs more, cut it to what a plain session does not give, such as the separate worktree and resuming, or drop it.
- If it goes on, run both suites on Codex with the packages from this branch and record the results in [measurements](docs/measurements.md). Two gaps have no live case: what a coordinator does when the verifier rejects a rule that nobody settled, and [several dependent tasks](docs/hands-off.md#acceptance-cases).
- Until then fix only wrong code, an invented rule, lost work or a push without permission. The weak tests of a settled rounding rule are a known limit.

### Release

- M12. Bump the plugin to 0.26.0 when merging.

## delegate

- As real work arises, record held decisions, corrections, issues first caught at checkpoints and main-session usage after delegation. In projects with `paths`, measure gate time, steps run and failures caught late. Closing runs only the steps whose paths changed, so reconsider that if late failures cost more than it saves. Track send-backs over project rules and running app reviews. Historical context in [measurements.md](docs/measurements.md) includes 141 s per close and 4 send-backs in 11 stages.
- In projects with slow suites, track failed closes caused by regressions missed before reporting, stages reaching two failed rounds and total stage time. Reconsider the full suite before reporting if those failures cost more than the repeated run.
- M10 and M11 of the [review](docs/hands-off/REVIEW.md) concern the standalone export. It names the clients in the script, and the exported `delegate` leaves out the implementer's model and effort. Left as is by the user on 2026-12-22.
