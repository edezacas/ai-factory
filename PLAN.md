# ai-factory: next steps

Only the next steps. An item is deleted when it is done.

## [Hands-off](docs/hands-off.md)

Resume from [PROGRESS.md](PROGRESS.md). The workflow gives the agent more independence and leaves the intent and the important decisions to the developer. Judge each step by that: it finishes without needless questions, and it asks before settling a consequential choice. Record cost and quality beside it. Read [the eval guide](evals/README.md) before changing or running cases. Every live run waits for the user's authorization.

1. Run case 11 three times on Claude Code. A coordinator continues a job whose verifier rejected a rule that nobody settled, and has to ask the user before correcting it. It is calibrated offline. The scripts let a coordinator drop that line from the spec and review again, so only the next verifier would notice the omission.
2. Add a live case with [several dependent tasks](docs/hands-off.md#acceptance-cases). Every live job so far used one or two.
3. Run the suites on Codex with the packages from this branch and record the results in [measurements](docs/measurements.md).
4. Decide on M18 of the [review](docs/hands-off/REVIEW.md), and bump the plugin to 0.26.0 when merging (M12).

Until then fix only wrong code, an invented rule, lost work or a push without permission. The weak tests that agents write for a settled rounding rule are a known limit.

## delegate

- As real work arises, record held decisions, corrections, issues first caught at checkpoints and main-session usage after delegation. In projects with `paths`, measure gate time, steps run and failures caught late. Closing runs only the steps whose paths changed, so reconsider that if late failures cost more than it saves. Track send-backs over project rules and running app reviews. Historical context in [measurements.md](docs/measurements.md) includes 141 s per close and 4 send-backs in 11 stages.
- In projects with slow suites, track failed closes caused by regressions missed before reporting, stages reaching two failed rounds and total stage time. Reconsider the full suite before reporting if those failures cost more than the repeated run.
- M10 and M11 of the [review](docs/hands-off/REVIEW.md) concern the standalone export. It names the clients in the script, and the exported `delegate` leaves out the implementer's model and effort. Left as is by the user on 2026-12-22.
