# ai-factory: next steps

Only the next steps. An item is deleted when it is done.

- Measure `delegate` 0.18.0 over about ten real stages in a project whose `harness.json` has `paths`. Read two things apart. For `--affected`, the gate time per close against the 141 s of 0.14.0 in `docs/measurements.md`, the `steps` each close ran, and the failures that only a later full gate found. For the rules copied into the task file and the look at the running app, the stages sent back and why, against 4 of 11. Revert `--affected` if what those late failures cost is more than it saves.
- Measure, over about ten real stages of `delegate` 0.18.0 in a project with a slow suite, what leaving the full suite to the gate costs: the closes that fail on a regression the implementer's own tests missed, the stages that reach the two failed rounds, and the time per stage. Go back to the full suite before reporting if those failures cost more than the repeated run.
