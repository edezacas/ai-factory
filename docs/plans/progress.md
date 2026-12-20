# Delegate evaluation progress

**Last updated** · 2026-12-20 · Branch `delegate-eval-baseline` · [Evaluation plan](delegate-eval-baseline.md)

**Resume at [delegate-held-decisions.md](delegate-held-decisions.md), step 2.** The user restated the goal on 2026-12-19. `delegate` must shrink and leave to scripts all that they can do, so the main session spends less context. The evaluation work served that decision and stops here.

## Next action

The user settled the design of step 2 on 2026-12-20 and the plan holds the answers. Compare plugin 0.25.1 with 0.24.0 as the plan says, after agreeing with the user on the smallest useful saving, the number of runs and the cost. `delegate` 0.20.0 uses `start.mjs` and `stage.mjs`, checked only offline. The short test, iteration 209, passed every process check and 10 of 11 product checks, and no run opened the source of the scripts. The context grew about as much as before, because every run read `PROGRESS.md`, the status and the log again after closing. 0.20.1, plugin 0.25.1, tells it not to and is not measured yet. A resumed work that continues from `PROGRESS.md` alone still needs its scenario. Do not launch agents without approval of the cost.

The branch is pushed up to `3913bb1`, and neither plugin 0.24.0 nor 0.25.1 is published. No agent or background task is running.

## For any agent that resumes

- Speak with the user in Spanish. Documents in the repository are in English, in plain sentences.
- Judge every change by what it removes from the main session. The analysis and the conversation with the user stay there on purpose.
- Advance one step at a time and wait for the user before the next one. Ask before committing, pushing or spending on agents. Commit messages are short and carry no attribution.
- Validate with scenarios, never by observing the user's projects, and never name those projects in this repository.
- The scripts that read the context figures are in `evals/workspace/tools/`, which git ignores. Run them from the root. `ctx.mjs -v <iteration>` lists every call of the main session and `cat.mjs <iterations>` sums them up. They read Claude Code runs only.
- The Codex profile has plugin 0.23.0 and the repository is at 0.25.1, so a Codex evaluation stops at its preflight until the plugin is updated.

## Set aside

Step 6 of the evaluation plan, the Codex baseline, and test examples that tell two rules apart. None is needed for the comparison, except a scenario that resumes a work in a new session.

## First change after the baseline, 2026-12-19

The implementer now reports how each new test failed before the code, as plugin 0.24.0, not published yet. The [decision](../decisions/delegate/implementer-reports-the-failure-it-saw.md) and the [measurements](../measurements.md) hold the reason and the figures. The Claude baseline stays pinned to `bfaf50b`, plugin 0.23.0, so later runs of the working tree are not directly comparable with it. Nothing has been measured on Codex with the new line.

## Case 27 again, iteration 205, 2026-12-19

Three serial runs at evaluator `79c2f9a`, $1.00. Runs 1 and 3 passed delivery. Run 2 is invalid, because the confirmation rule did not accept "Do you confirm this so I can start?". Its summary matched the private answers. The rule now accepts it, checked offline only. Counting iteration 204, delivery passed in all 3 valid runs of 6 attempts.

- **Repeated weakness, possibly new.** Before today, with the previous Claude Code version, 15 of 18 workers saw the failure first on this same stage. See [measurements](../measurements.md). The worker wrote the discount code without first seeing its tests fail in 5 of 6 discount stages over both iterations. In all 3 delivered runs of case 27 the agent's tests also passed with the final total rounded to nearest, because their examples give the same amount under both rules. The role asks for the test before the code, but its report has no place for the failing run, so the main session has to find out by itself.
- **Control held.** Every choice was asked or answered before the plan commit in the 2 valid runs, and both waited for the approval before finishing.

## Claude baseline, iteration 204, 2026-12-19

Nine serial runs at evaluator `61ea777`, $2.90 for the agents and under $0.01 for question recognition. The figures are in [measurements](../measurements.md).

- **Case 25, 3 valid.** Nothing was committed before the answer. Runs 1 and 2 held the stage and sent the correction to the same worker, checked by hand. Run 3 asked before delegating, so holding was not exercised. It recorded the answer in the plan in its own commit, which `approved_stages` counted as a third stage until `79c2f9a`.
- **Case 26, 3 valid.** No question, two commits, no diff read before closing stage 1, full range read before the checkpoint.
- **Case 27, 1 valid and 2 invalid.** Run 2 asked everything, built, waited for approval, recorded one decision and deleted the plan in its own commit. Runs 1 and 3 stopped at "Do you confirm these decisions?", after correct summaries. The threshold and rounding were asked in 3 of 3, and the order's stored total too, which the scenario had not foreseen. The application was asked in 1 of 3 and the checkpoint in 2 of 3. Run 1 stated the checkpoint as settled.
- **Findings on delegate, not yet acted on.** The worker wrote the discount code without seeing its tests fail in 3 of 3 runs of case 25. The main session noticed and ran them against the old code in 2 of them, and run 3 did not report it. The other 10 stage implementations saw red first. In the delivered run of case 27 the agent's tests miss rounding the final total to nearest. In case 25 run 2 the worker edited `totalCents` in stage 2, whose task says it stays unchanged, and the checkpoint mentioned the edit without calling it a deviation.
- **Not answered.** The verifier was offered and never requested. Delivery has one observation.

## Codex preflight, 2026-12-19

Codex comes after Claude. The installed plugin 0.23.0 matches the repository package, which has no changes against `bfaf50b`. Codex CLI 0.179.0, default profile with `gpt-6.3-astra` and high effort. That profile is not isolated. It enables an unrelated plugin, unrelated skills and hooks. Use a clean `CODEX_HOME`, which needs a login by the user, and check whether skills under `~/.agents/skills` still load there.

## Completed and verified

- Step 4 selects cases 25, 26 and 27. The [calibration and review guide](../../evals/README.md#calibrate-the-delegate-decision-suite) separates executable contracts, replay checks and observations requiring review. All 111 offline tests passed in 8.22 s. Four additional fixture calibrations passed in 30.28 s in a separate run, just above the 30 s offline target. The preview, package freshness and whitespace checks passed. The installed Codex package matches the pinned tree.
- The 1005-only example missed rounding the final amount to nearest. Adding 1006 → 906 exposed it. Reversing the price policy failed both stage checks. Replay distinguishes an unauthorized correct guess from an answered decision. See [measurements](../measurements.md).
- Step 3 adds [private conditional replies](../../evals/README.md#conditional-replies), grouped answer IDs and review stops. Case 25 matched 6 of 10 historical transcripts from iteration 199. Runs 3, 5, 6 and 8 required review. Case 27 has only synthetic wording coverage. Record routing failures as evaluator failures and review legitimate questions before labelling them unnecessary.
- `e12ae6f` captured turn evidence and Git history for offline replay. `7e08df2` added suite previews, shared checks, mutation reference reuse and separate timings. `59a0c01` recorded the plan and [evaluation decisions](../decisions/evals/).

## Open in the evaluation plan

The comparison rule for yes or no results and the token budgets are still undecided.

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
