# Delegate evaluation progress

**Last updated** · 2026-12-19 · Branch `delegate-eval-baseline` · [Evaluation plan](delegate-eval-baseline.md)

**Resume at step 5 — establish the Codex baseline.** The user deferred live runs to 2026-12-20. No live evaluation has run for this plan. Get explicit approval before spending quota. The last commit is `e12ae6f`. Steps 3 and 4 are verified in the working tree, including new untracked evaluator and test files.

## Next action

Review `git status -sb` and pin the evaluator and scenario revisions before measuring. Check the isolated Codex profile, CLI, plugin, actor settings, permissions, timeouts and dependencies against [step 5](delegate-eval-baseline.md#5-establish-the-codex-baseline). The preview below is offline. Removing `--dry-run` schedules nine real agent runs, serially, without a judge.

## Step 5 preflight, 2026-12-19

Offline only, no agent has run.

- **Ready.** The skills, roles, client inputs and Codex package have no changes against `bfaf50b` outside the evals. The installed plugin 0.23.0 is enabled and identical to the repository package. The 111 offline tests, 4 calibrations, preview, package and whitespace checks pass. Codex CLI 0.179.0, Node 26.15.1, TypeScript 5.9.3, Vitest 3.2.7. The default profile sets `gpt-6.3-astra` with high effort. Each turn has 300 s.
- **Blocked, profile.** The default Codex profile is not isolated. It enables an unrelated plugin, carries unrelated skills and runs hooks after tool use and on stop. Use a clean `CODEX_HOME`, which needs a login by the user. Skills under `~/.agents/skills` may still load from the home folder, so check that too.
- **Blocked, revisions.** Steps 3 and 4 are uncommitted, so the evaluator and scenarios have no revision to pin.

## Completed and verified

- Step 4 selects cases 25, 26 and 27. The [calibration and review guide](../../evals/README.md#calibrate-the-delegate-decision-suite) separates executable contracts, replay checks and observations requiring review. All 111 offline tests passed in 8.22 s. Four additional fixture calibrations passed in 30.28 s in a separate run, just above the 30 s offline target. The preview, package freshness and whitespace checks passed. The installed Codex package matches the pinned tree.
- The 1005-only example missed rounding the final amount to nearest. Adding 1006 → 906 exposed it. Reversing the price policy failed both stage checks. Replay distinguishes an unauthorized correct guess from an answered decision. See [measurements](../measurements.md).
- Step 3 adds [private conditional replies](../../evals/README.md#conditional-replies), grouped answer IDs and review stops. Case 25 matched 6 of 10 historical transcripts from iteration 199. Runs 3, 5, 6 and 8 required review. Case 27 has only synthetic wording coverage. Record routing failures as evaluator failures and review legitimate questions before labelling them unnecessary.
- `e12ae6f` captured turn evidence and Git history for offline replay. `7e08df2` added suite previews, shared checks, mutation reference reuse and separate timings. `59a0c01` recorded the plan and [evaluation decisions](../decisions/evals/).

## Remaining work and limits

- After the baseline, probe recovery and failures (6). Keep the product fixed at `bfaf50b` (plugin 0.23.0, delegate 0.19.0). The [held-decisions plan](delegate-held-decisions.md) stays paused after its first step.
- The binary comparison rule remains open. Keep the existing evidence convention until the user agrees to a replacement. Set token budgets after measuring the baseline.

## Offline checks

Run the calibration with the fixture dependencies installed. If sandboxed Node subprocesses return empty output or EPERM, run the tests with escalation.

```bash
git status -sb
node evals/run.mjs --suite delegate/decisions --dry-run
CODEX_BIN=/usr/bin/codex npm test
node --test skills/productivity/delegate/evals/calibrate.mjs
node scripts/build.mjs --check
git diff --check
```
