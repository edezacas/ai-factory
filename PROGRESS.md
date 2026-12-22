# Hands-off development handoff

**Offline implementation reviewed on 2026-12-21. Parallel work removed on 2026-12-22. Fixes pending before live validation.** Work on branch `hands-off` from `master` at `f4b8615`. H1 began in `3279838`. Use `git status -sb` and `git log -3 --oneline` for the latest checkpoint. No merge, push or release is part of this work.

## Resume here

1. Read `AGENTS.md`, [the workflow](docs/hands-off.md), [implementation spec](docs/hands-off/SPEC.md), [the review](docs/hands-off/REVIEW.md) and [remaining work](PLAN.md). Read the [eval guide](evals/README.md) before touching or running evaluations.
2. Keep `delegate` unchanged, including scripts, roles, dispatch, generated packages and checkpoint policy. Each workflow must work when installed alone. The [build](scripts/build.mjs) embeds the [shared engineering rules](docs/decisions/hands-off/shared-engineering-rules.md) in both clients' `hands-off` role files. The [standalone exporter](scripts/standalone.mjs) bundles companion instructions for `delegate` at export time. See the [installation examples](README.md#install-one-workflow-from-a-checkout).
3. The next step is H13 in [PLAN.md](PLAN.md). An independent review found a false verification, several dead ends and a live eval that could pass by construction, none of which the offline tests caught. H12 closed the false verification for the files a task lists, H13 to H19 fix the rest and H20 covers ignored files it does not list (review C1). H10 live validation waits for H13 to H19 and for the user's authorization. Do not spend live quota on resumption without new instructions. Before live runs, ensure the client uses the package from this branch. An older installation can share the same plugin version.
4. Keep this file current for a change of client. It tracks development of the skill. Jobs created by the installed skill have separate private records in the project's common Git directory.

## Implemented and exercised offline

This table records what the offline tests exercise. The [review](docs/hands-off/REVIEW.md) lists where these mechanisms still fail.

| ID | Evidence and locations |
|---|---|
| H1–H3 | [Evidence](evals/evidence.mjs) and [replay](evals/replay.mjs) check decision timing and original checkout digests. [Delivery](evals/delivery.mjs) reconstructs the job commit for hidden tests. Invalid candidates fail. Concurrent fixtures clean up after a setup failure. |
| H4 | Both clients package local assets. Standalone exports work after removal of the source copy. [Build tests](evals/build.test.mjs) exercise propagation of testing, design and review changes while keeping the user report out of the autonomous verifier. Supervised source and generated trees match master. |
| H5–H6 | [Instructions](skills/productivity/hands-off/SKILL.md), [commands](skills/productivity/hands-off/references/commands.md), explicit invocation and client dispatch are in place. The installed scripts resume a held task across clients in the same local clone. Both pricing cases pass with scripted worker and review inputs. |
| H7–H8, H11–H12 | Real Git fixtures cover one task at a time in the job worktree, dependencies, a question before and after a task starts, revised scope, pinned checks, listed files that Git ignores and recovery after Git advances. Recovery preserves divergent index and working contents. |
| H9 | The review packet excludes implementation reports. Tests reject stale or incomplete verdicts and exercise corrections, unavailable evidence and a persistent failure budget. Actual independent judgement requires live validation. |
| H10 | Offline checks passed. [Recorded observations](docs/measurements.md#hands-off-offline-calibration). Both dry runs schedule two pricing cases with three repetitions each, six per client. No live cases or judges ran. |

## Reproduce the offline checks

From the repository root, with the acme-app dependencies already installed. On this machine the full suite used `CODEX_BIN=/usr/bin/codex`. Git subprocesses and the interruption fixtures need a test environment that allows local process creation and signals.

```sh
node scripts/build.mjs --check
npm test
node --test skills/productivity/hands-off/evals/calibrate.mjs
node evals/run.mjs --suite hands-off/pricing --dry-run
node evals/run.mjs --suite hands-off/pricing --client claude --dry-run
git diff --exit-code master -- skills/productivity/delegate packages/codex/skills/delegate packages/claude-code/skills/delegate roles packages/codex/agents packages/claude-code/agents
```

On 2026-12-22, with one task at a time, the full suite passed 229 tests with zero skips. All three calibration tests, the build check, both dry runs and the supervised tree comparison passed. Rebuild with `node scripts/build.mjs` after editing package inputs.

## Defaults and limits to revisit

- Resume assumes one local clone and a shared PID namespace. A hard interruption can leave an inactive temporary index directory under the private job directory. No command removes a job or its worktree yet.
- The coordinator is meant to continue unaffected tasks after diagnosing an existing failure, but every close then fails and is charged, so the job exhausts (review H1). Verified delivery requires all checks to pass. Baseline commands remain required even if a task edits the project harness.
- A job runs one task at a time and stops at three failed closes or failed reviews. A question in a started task blocks the other tasks until the answer, as the user chose on 2026-12-22. Today the budget is also charged for hooks, missing dependencies and other failures that are not defects (review H4). Measure the effect of these limits before release.
- The first live batch would be 12 runs. Inspect transcripts and activity for unnecessary questions, missed decisions, actual isolation and independent review. The default suite uses executable checks only. Further acceptance cases and the measurement criteria are in [PLAN.md](PLAN.md).
