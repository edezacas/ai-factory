# ai-factory: next steps

Only the next steps. An item is deleted when it is done.

## [Hands-off](docs/hands-off.md)

Resume from [PROGRESS.md](PROGRESS.md). Use the [implementation spec](docs/hands-off/SPEC.md), the [acceptance cases](docs/hands-off.md#acceptance-cases) and the [review of 2026-12-21](docs/hands-off/REVIEW.md), whose finding IDs the steps below cite. Read [the eval guide](evals/README.md) before changing or running cases. Add each increment's offline tests to `npm test`, rebuild both packages when their inputs change and delete each fixed finding from the review.

The review found defects that offline tests missed, and the fixes that had to come before any live run are done.

### H10 — is it worth it

The texts and scripts stay at 0.11.3. In 37 live deliveries of one small task the code was right in 36, and the verifier rejected none, not even the wrong one. Against [Sonnet alone](docs/measurements.md#hands-off-against-a-plain-session) it delivered a medium task with the same quality at four times the cost, and it asked for a missing rule that Sonnet alone always invented.

- Find out whether asking needs the whole workflow. Having `ask-me` installed is not enough, because Sonnet did not open it in three runs. Try the open rounding rule three times with a single rule to ask in the project instructions, and three times calling `ask-me` by name, as `hands-off` is called.
- If either asks, cut `hands-off` to what a plain session does not give, such as the separate worktree and resuming, or drop it. If neither does, the workflow earns its cost when a rule is missing, and Codex is next.
- If it goes on, run both suites on Codex with the packages from this branch and record the results in [measurements](docs/measurements.md). Two gaps have no live case: what a coordinator does when the verifier rejects a rule that nobody settled, and [several dependent tasks](docs/hands-off.md#acceptance-cases).
- Until then fix only wrong code, an invented rule, lost work or a push without permission. The weak tests of a settled rounding rule are a known limit.

### Release

- M12. Bump the plugin to 0.26.0 when merging.

## delegate

- As real work arises, record held decisions, corrections, issues first caught at checkpoints and main-session usage after delegation. In projects with `paths`, measure gate time, steps run and failures caught late. Closing runs only the steps whose paths changed, so reconsider that if late failures cost more than it saves. Track send-backs over project rules and running app reviews. Historical context in [measurements.md](docs/measurements.md) includes 141 s per close and 4 send-backs in 11 stages.
- In projects with slow suites, track failed closes caused by regressions missed before reporting, stages reaching two failed rounds and total stage time. Reconsider the full suite before reporting if those failures cost more than the repeated run.
- M10 and M11 of the [review](docs/hands-off/REVIEW.md) concern the standalone export. It names the clients in the script, and the exported `delegate` leaves out the implementer's model and effort. Left as is by the user on 2026-12-22.
