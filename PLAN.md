# ai-factory: next steps

Only the next steps. An item is deleted when it is done.

- Merge `delegate-eval-baseline`, which holds `delegate`'s bookkeeping in scripts, and publish plugin 0.25.4, once the user agrees.
- Add a case with two failed rounds in a row, once the user approves its cost. The scripts stop the third attempt until the user answers, and no agent has met that stop yet.
- As real work arises, record held decisions, corrections, issues first caught at checkpoints and main-session usage after delegation. In projects with `paths`, measure gate time, steps run and failures caught late. Reconsider `--affected` if late failures cost more than it saves. Track send-backs over project rules and running app reviews. Historical context in [measurements.md](docs/measurements.md) includes 141 s per close and 4 send-backs in 11 stages.
- In projects with slow suites, track failed closes caused by regressions missed before reporting, stages reaching two failed rounds and total stage time. Reconsider the full suite before reporting if those failures cost more than the repeated run.
