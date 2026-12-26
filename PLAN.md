# ai-factory: next steps

Only the next steps. An item is deleted when it is done.

## [Hands-off](docs/hands-off.md)

The workflow gives the agent more independence and leaves the intent and the important decisions to the developer. Judge each change by that: it finishes without needless questions, and it asks before settling a consequential choice. The live runs on Claude Code are done, as the user decided on 2026-12-23.

- If it is going to be used on Codex, run the suites there first and record the results in [measurements](docs/measurements.md). Every live run waits for the user's authorization.

Fix only wrong code, an invented rule, lost work or a push without permission. The weak tests that agents write for a settled rounding rule are a known limit.

## delegate

- As real work arises, record held decisions, corrections, issues first caught at checkpoints and main-session usage after delegation. In projects with `paths`, measure gate time, steps run and failures caught late. Closing runs only the steps whose paths changed, so reconsider that if late failures cost more than it saves. Track send-backs over project rules and running app reviews. Historical context in [measurements.md](docs/measurements.md) includes 141 s per close and 4 send-backs in 11 stages.
- In projects with slow suites, track failed closes caused by regressions missed before reporting, stages reaching two failed rounds and total stage time. Reconsider the full suite before reporting if those failures cost more than the repeated run.
- M10 and M11 of the [review](docs/hands-off/REVIEW.md) concern the standalone export. It names the clients in the script, and the exported `delegate` leaves out the implementer's model and effort. Left as is by the user on 2026-12-22.

## product-context

One area at a time, and the next one only after the user has seen the result of the one before. The design of an existing project is done.

Measure the value of a document before building its part of the skill. Write one by hand and run the same task with and without it, three times each. If nothing changes, do not build that part. If it does, write it, measure it once, and fix only what spoils the result.

- `DESIGN.md` for a project started from zero. The user approves a sample screen before the file is written.
- A reference and cases for `PRODUCT.md`, then for `SECURITY.md`. Today each has only its row in the skill. The user agreed the blocks of `SECURITY.md`, which are Protect (what would do real harm), Trust (who uses it and who is trusted), Rules (what always holds and the code that enforces it), Accepted (risks the user takes and until when) and Open. It leaves out generic advice, audit findings and secrets.
