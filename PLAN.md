# ai-factory: next steps

Only the next steps. An item is deleted when it is done.

## [Hands-off](docs/hands-off.md)

Resume from [PROGRESS.md](PROGRESS.md). The workflow gives the agent more independence and leaves the intent and the important decisions to the developer. Judge each step by that: it finishes without needless questions, and it asks before settling a consequential choice. Record cost and quality beside it. Read [the eval guide](evals/README.md) before changing or running cases. Every live run waits for the user's authorization.

1. Make the verifier overlap a new operation with each existing one that writes the same data. In [iteration 253](docs/measurements.md#hands-off-live-trials) one of three large deliveries lost a shipment that way and its verifier passed it. Seed that commit in a case for a lone verifier, like cases 3 and 6, and run it before and after the change.
2. Run the suites on Codex with the packages from this branch and record the results in [measurements](docs/measurements.md).
3. Decide on M18 of the [review](docs/hands-off/REVIEW.md), and bump the plugin to 0.26.0 when merging (M12).

Until then fix only wrong code, an invented rule, lost work or a push without permission. The weak tests that agents write for a settled rounding rule are a known limit.

## delegate

- As real work arises, record held decisions, corrections, issues first caught at checkpoints and main-session usage after delegation. In projects with `paths`, measure gate time, steps run and failures caught late. Closing runs only the steps whose paths changed, so reconsider that if late failures cost more than it saves. Track send-backs over project rules and running app reviews. Historical context in [measurements.md](docs/measurements.md) includes 141 s per close and 4 send-backs in 11 stages.
- In projects with slow suites, track failed closes caused by regressions missed before reporting, stages reaching two failed rounds and total stage time. Reconsider the full suite before reporting if those failures cost more than the repeated run.
- M10 and M11 of the [review](docs/hands-off/REVIEW.md) concern the standalone export. It names the clients in the script, and the exported `delegate` leaves out the implementer's model and effort. Left as is by the user on 2026-12-22.
