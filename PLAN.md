# ai-factory: next steps

Only the next steps. An item is deleted when it is done.

## [Hands-off](docs/hands-off.md)

Resume from [PROGRESS.md](PROGRESS.md). Use the [implementation spec](docs/hands-off/SPEC.md), the [acceptance cases](docs/hands-off.md#acceptance-cases) and the [review of 2026-12-21](docs/hands-off/REVIEW.md), whose finding IDs the steps below cite. Read [the eval guide](evals/README.md) before changing or running cases. Add each increment's offline tests to `npm test`, rebuild both packages when their inputs change and delete each fixed finding from the review.

The review found defects that offline tests missed, and the fixes that had to come before any live run are done.

### H10 — live validation

- Claude Code ran both cases of `hands-off/pricing` three times on 2026-12-22. When live quota is authorized, do the same on Codex using the packages from this branch. Check that the settled case needs no clarification and the open case asks only for rounding before any affected commit. Inspect actual worker and verifier activity as well as hidden checks and checkout preservation.
- The `hands-off/acceptance` suite ran once on Claude Code. The resume and the remote passed. In case 3 the main session corrected the seeded defect before any review, so change that case to give the defect straight to a verifier. Then run the suite three times. Record missed decisions, unnecessary interruptions, false passes and recovery in [measurements](docs/measurements.md) before comparing cost and elapsed time. Only separated differences count.
- Other [acceptance cases](docs/hands-off.md#acceptance-cases), such as several dependent tasks, have only offline tests.

### H20 — after the first live batch

- M6, M15, M17 and the low findings. Quiet gates, a job summary in place of the full JSON, `abandon`, workers told to use no other installed skill, and clearer errors.

### Release

- M12. Bump the plugin to 0.26.0 when merging.

## delegate

- As real work arises, record held decisions, corrections, issues first caught at checkpoints and main-session usage after delegation. In projects with `paths`, measure gate time, steps run and failures caught late. Closing runs only the steps whose paths changed, so reconsider that if late failures cost more than it saves. Track send-backs over project rules and running app reviews. Historical context in [measurements.md](docs/measurements.md) includes 141 s per close and 4 send-backs in 11 stages.
- In projects with slow suites, track failed closes caused by regressions missed before reporting, stages reaching two failed rounds and total stage time. Reconsider the full suite before reporting if those failures cost more than the repeated run.
- M10 and M11 of the [review](docs/hands-off/REVIEW.md) concern the standalone export. It names the clients in the script, and the exported `delegate` leaves out the implementer's model and effort. Left as is by the user on 2026-12-22.
