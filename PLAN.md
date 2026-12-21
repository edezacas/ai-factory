# ai-factory: next steps

Only the next steps. An item is deleted when it is done.

## [Hands-off](docs/hands-off.md)

Resume from [PROGRESS.md](PROGRESS.md). Use the [implementation spec](docs/hands-off/SPEC.md) and [acceptance cases](docs/hands-off.md#acceptance-cases). Read [the eval guide](evals/README.md) before changing or running cases. Add each increment's offline tests to `npm test` and rebuild both packages when their inputs change.

### H10 — live validation pending

- When live quota is authorized, run both cases of `hands-off/pricing` three times per client using the packages from this branch. Check that the settled case needs no clarification and the open case asks only for rounding before any affected commit. Inspect actual worker and verifier activity as well as hidden checks and checkout preservation.
- Exercise remaining [acceptance cases](docs/hands-off.md#acceptance-cases) in live sessions, especially parallel work, interruptions, correction and unavailable verification. Record missed decisions, unnecessary interruptions, false passes and recovery in [measurements](docs/measurements.md) before comparing cost and elapsed time. Only separated differences count.

## delegate

- As real work arises, record held decisions, corrections, issues first caught at checkpoints and main-session usage after delegation. In projects with `paths`, measure gate time, steps run and failures caught late. Closing runs only the steps whose paths changed, so reconsider that if late failures cost more than it saves. Track send-backs over project rules and running app reviews. Historical context in [measurements.md](docs/measurements.md) includes 141 s per close and 4 send-backs in 11 stages.
- In projects with slow suites, track failed closes caused by regressions missed before reporting, stages reaching two failed rounds and total stage time. Reconsider the full suite before reporting if those failures cost more than the repeated run.
