# ai-factory: next steps

Only the next steps. An item is deleted when it is done.

## [Hands-off](docs/hands-off.md)

1. Turn the [acceptance cases](docs/hands-off.md#acceptance-cases) into client-neutral fixtures and checks under `skills/productivity/hands-off/evals/`. Read [the eval guide](evals/README.md) first. Calibrate offline with both valid and invalid histories, including a correct result committed before the user answered.
2. Isolate the reusable gate, scope, commit and recovery code. Choose how to package it and store run state. Test that a full gate can finish without waiting for review in the new mode and that `delegate` still holds its checkpoints and two-failure limit.
3. Create and resume one Git worktree per job. Test two jobs in the same repository with staged and untracked files in the original checkout. Teach the eval runner to observe job and task worktrees, check the delivered commit and clean up its own fixtures.
4. Implement the explicit `hands-off` entry point, task templates and dispatch for both clients. Cover a single task from prompt to checked commit, including evidence-based decisions, a held question and resumption. Verify that other workflows keep their current activation rules.
5. [Run independent tasks in parallel](docs/hands-off.md#3-implement-independent-tasks-in-parallel) in temporary worktrees. Test actual overlap, dependency ordering, resource isolation, sequential fallback and safe cleanup. Integrate through one writer and exercise conflicts, combined failures and interrupted integration.
6. Wire in mandatory independent verification of the integrated revision against the original request, correction and re-verification. Set a provisional retry budget and test exhaustion, missing evidence and invalidation after edits. Deliver only the verified revision. Include new offline tests in `npm test`.
7. Rebuild both packages and run `node scripts/build.mjs --check` and `npm test`. Exercise the cases three times per client. Inspect missed decisions, unnecessary questions, false passes and recovery before comparing parallel and sequential cost and elapsed time. Record results in [measurements.md](docs/measurements.md) and use only separated differences as evidence. Document supported use and limits in the README and update the brief.

## delegate

- As real work arises, record held decisions, corrections, issues first caught at checkpoints and main-session usage after delegation. In projects with `paths`, measure gate time, steps run and failures caught late. Closing runs only the steps whose paths changed, so reconsider that if late failures cost more than it saves. Track send-backs over project rules and running app reviews. Historical context in [measurements.md](docs/measurements.md) includes 141 s per close and 4 send-backs in 11 stages.
- In projects with slow suites, track failed closes caused by regressions missed before reporting, stages reaching two failed rounds and total stage time. Reconsider the full suite before reporting if those failures cost more than the repeated run.
