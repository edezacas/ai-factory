# Hands-off development handoff

**In development at version 0.11.4.** The user paused it on 2026-12-22 and resumed it on 2026-12-23, because it is a [way of working they choose](docs/decisions/hands-off/separate-skill.md) and was never meant to beat a plain session.

**Offline implementation reviewed on 2026-12-21. Parallel work removed on 2026-12-22. The fixes that had to precede live validation are done.** Work on branch `hands-off` from `master` at `f4b8615`. H1 began in `3279838`. Use `git status -sb` and `git log -3 --oneline` for the latest checkpoint. No merge, push or release is part of this work.

## Resume here

1. Read `AGENTS.md`, [the workflow](docs/hands-off.md), [implementation spec](docs/hands-off/SPEC.md), [the review](docs/hands-off/REVIEW.md) and [remaining work](PLAN.md). Read the [eval guide](evals/README.md) before touching or running evaluations.
2. Keep `delegate` unchanged, including scripts, roles, dispatch, generated packages and checkpoint policy. Each workflow must work when installed alone. The [build](scripts/build.mjs) embeds the [shared engineering rules](docs/decisions/hands-off/shared-engineering-rules.md) in both clients' `hands-off` role files. The [standalone exporter](scripts/standalone.mjs) bundles companion instructions for `delegate` at export time. See the [installation examples](README.md#install-one-workflow-from-a-checkout).
3. The next step is the first one in [PLAN.md](PLAN.md). Do not run anything on Codex or spend live quota without new instructions. Before live runs, ensure the client uses the package from this branch. An older installation can share the same plugin version.
4. Keep this file current for a change of client. It tracks development of the skill. Jobs created by the installed skill have separate private records in the project's common Git directory.

## Implemented and exercised offline

This table records what the offline tests exercise. The [review](docs/hands-off/REVIEW.md) lists where these mechanisms still fail.

| ID | Evidence and locations |
|---|---|
| H1–H3 | [Evidence](evals/evidence.mjs) and [replay](evals/replay.mjs) check decision timing and original checkout digests. [Delivery](evals/delivery.mjs) reconstructs the job commit for hidden tests and requires a saved job verified at that commit. Process failures count as failed checks. Invalid candidates fail. Concurrent fixtures clean up after a setup failure. |
| H4 | Both clients package local assets. Standalone exports work after removal of the source copy. [Build tests](evals/build.test.mjs) exercise propagation of testing, design and review changes, unexpected review sections and independence from the supervised role catalog, while keeping the user report out of the autonomous verifier. Supervised source and generated trees match master. |
| H5–H6 | [Instructions](skills/productivity/hands-off/SKILL.md), [commands](skills/productivity/hands-off/references/commands.md), explicit invocation and client dispatch are in place. The installed scripts resume a held task across clients in the same local clone. Both pricing cases pass with scripted worker and review inputs, including the seeded mistakes that the agent's tests must catch. |
| H7–H8, H11–H14, H19 | Real Git fixtures cover one task at a time in the job worktree, dependencies, a question before and after a task starts, revised scope, pinned checks, listed files that Git ignores, tasks without changes, spec-only corrections, project hooks, which failures cost an attempt, commits made outside the job, an interrupted start, recovery after Git advances and the removal of a job. Recovery preserves divergent index and working contents. |
| H9, H15, H21 | The gate and the verifier run in a fresh copy of the commit, prepared with the saved setup command. A file the commit lacks fails there. The packet carries every request and each decision with its source, quoted when it is a file, and excludes implementation reports. The verifier reads the packet from a file and the verdict is read from the file it wrote. Tests reject stale or incomplete verdicts and exercise corrections, unavailable evidence and a persistent failure budget. Actual independent judgement requires live validation. |
| H10 | Offline checks passed. [Recorded observations](docs/measurements.md#hands-off-offline-calibration). Both dry runs schedule two pricing cases with three repetitions each, six per client. Five single-run [live trials](docs/measurements.md#hands-off-live-trials) with Claude found problems, and then both pricing cases ran three times each. The three acceptance cases then ran three times each. Verifiers rejected the seeded defect, new sessions resumed the held job and nothing was pushed. All five cases then ran once on version 0.9 and once on 0.10, which failed the open case. Version 0.10.1 passed that case three times. No Codex case or judge ran. |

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

On 2026-12-22, with one task at a time, the full suite passed 304 tests with zero skips. All nine calibration tests, the build check, both dry runs and the supervised tree comparison passed. Rebuild with `node scripts/build.mjs` after editing package inputs.

## Defaults and limits to revisit

- Resume assumes one local clone and a shared PID namespace. A hard interruption can leave an inactive temporary index directory under the private job directory. `abandon` removes a job at the user's request and keeps a branch whose commits are nowhere else.
- A job plans nothing until the baseline passes, as the user chose on 2026-12-22, so it cannot take a request to repair a check that fails in the starting commit. Baseline commands remain required even if a task edits the project harness.
- A job runs one task at a time and stops at three failed closes or failed reviews. A question in a started task blocks the other tasks until the answer, as the user chose on 2026-12-22. Only defects in the change cost an attempt, so nothing bounds a loop on environment failures. Measure the effect of these limits before release.
- The live eval gives Codex network access and write access to the disposable root, and caps each Claude invocation at $10 unless `--budget` says otherwise. When Codex hides a worker's prompt and its first command does not name the role file, the launch of a verifier stays unknown and the run only warns.
- Version 0.9.0 has one live run per case, on Claude Code only. Version 0.10.0 rewrites the texts of the coordinator and both roles in schematic form, with the same rules, and documents a decision in the task that applies it. One live run per case on Claude Code found a regression: with the rounding rule missing, the coordinator chose one instead of asking, and the verifier passed it. Version 0.10.1 returns to `SKILL.md` the rule to ask when no words settle a choice, and the verifier names the source of each criterion. The open case then passed in its three runs. No other case has run on it. Case 6 of the acceptance suite gives a lone verifier a rule that nobody settled. All three live runs approved it, taking the spec as its own source or naming none. Version 0.11.0 makes `verdict` [require the words that settle each criterion](docs/decisions/hands-off/verdict-quotes-each-criterion.md). In three live runs the verifier still approved the invented rule, attributing it to the user, and the script rejects those verdicts. Sound jobs still pass, one of three after a second review for an inexact quote. What a coordinator does after such a rejection is not measured. Version 0.11.1 lets the verifier check its own file with the script before answering. Its three verifiers rejected the invented rule, and three sound jobs passed at the first review. Version 0.11.2 only makes that command work from any folder. Cases 2 to 5 ran once on it with no failure of the workflow. Those runs showed two gaps. A coordinator saved its own words as an answer of the user, and a resumed job left the answered rule out of the project document. Version 0.11.3 checks the user's words against the saved requests and lets `answer` add the document. Cases 2, 4 and 5 ran once on it and both gaps stayed closed. The tests that agents write for a settled rounding rule remain weak, which is accepted as a known limit. A [comparison with Sonnet alone](docs/measurements.md#hands-off-against-a-plain-session) found the same quality at four times the cost on a medium task, and that Sonnet alone never asked for a missing rule. `ask-me` called by name also asked every time, with more questions and a summary to confirm. The shorter output left no coordinator without data and no agent opened another skill. Inspect transcripts and activity for unnecessary questions, missed decisions, actual isolation and independent review. The default suite uses executable checks only. Further acceptance cases and the measurement criteria are in [PLAN.md](PLAN.md).
