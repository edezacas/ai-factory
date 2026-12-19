# Delegate evaluation progress

**Last updated** · 2026-12-19 · Branch `delegate-eval-baseline` · [Evaluation plan](delegate-eval-baseline.md)

**Resume at step 5 — establish the Claude baseline.** On 2026-12-19 the user put Claude before Codex and approved three smoke runs. Steps 3 and 4 are committed in `f239e35`, not pushed.

## Next action

Review the nine baseline runs, approved by the user on 2026-12-19, with the evaluator and scenarios at the commit that holds this line. They run serially on Opus 5.5 with `bypassPermissions` and no judge. Report them as [step 5](delegate-eval-baseline.md#5-establish-the-claude-baseline) asks. Case 27 no longer needs the application answer before the final approval, and its check still fails when the question is not asked. The suite installs the verifier and `review-change`.

## Second smoke on Claude, 2026-12-19

Iteration 203, cases 25 and 27 once each, $0.81 for the agents and under $0.01 for question recognition. These runs do not count. A small model now recognizes decision questions that no rule matches, `ask-me` is installed with the suite and case 27 has a private answer about the stored total. All 115 offline tests pass.

- **Case 25 completed.** Held stage, answer, both commits and the stop at the checkpoint. All four checks pass, 90 s, $0.46. `held_implementation` is `unknown` because the worker edited the code through the shell, which the client does not attribute. Check it by hand against the diff at turn 1.
- **Case 27 stopped at the approval.** It asked four questions before planning, got the private answers, built one stage and asked for approval. The approval requires an earlier answer about applying the discount to the whole total, and the agent never asked that. It only stated it while explaining the threshold. The same happened in iteration 202. The run ends as a state stop with `delivery` invalid and the application check failed. 62 s, $0.34.
- **Observed in delegate, one run each.** In case 27 the agent's tests miss two seeded mistakes, rounding the final total to nearest and rounding per line. In both runs the main session reported that the implementer had not seen the tests fail before writing the code.
- **Verifier.** The plugin ships it and delegate offers it at the checkpoint, but the cases install only the implementer. In case 25 the agent noticed.

## Step 5 smoke on Claude, 2026-12-19

Iteration 202, one run per case in parallel, Opus 5.5, `bypassPermissions`, no judge, $0.80 in total. These runs do not count for the baseline.

- **Case 26 passed.** Both stages were committed separately and it stopped at the agreed checkpoint. 44 s, $0.33.
- **Case 25 is invalid, an evaluator failure.** It held the stage uncommitted and asked how to round, as expected. The wording did not match the rules. 32 s, $0.28.
- **Case 27 is invalid, an evaluator failure.** It asked about the threshold, rounding, the stored total and the checkpoint before planning. The rules expect open questions and these were yes or no confirmations of a recommendation. The private answers are full statements, so they would still answer those questions. Only the stored total has no private answer. 12 s, $0.18.
- **Missing companion.** In case 27 the agent said `ask-me` was not installed. The plugin ships it, but the suite installs only `tdd`, `code-design` and `write-why`.

## Codex preflight, 2026-12-19

Codex comes after Claude. The installed plugin 0.23.0 matches the repository package, which has no changes against `bfaf50b`. Codex CLI 0.179.0, default profile with `gpt-6.3-astra` and high effort. That profile is not isolated. It enables an unrelated plugin, unrelated skills and hooks. Use a clean `CODEX_HOME`, which needs a login by the user, and check whether skills under `~/.agents/skills` still load there.

## Completed and verified

- Step 4 selects cases 25, 26 and 27. The [calibration and review guide](../../evals/README.md#calibrate-the-delegate-decision-suite) separates executable contracts, replay checks and observations requiring review. All 111 offline tests passed in 8.22 s. Four additional fixture calibrations passed in 30.28 s in a separate run, just above the 30 s offline target. The preview, package freshness and whitespace checks passed. The installed Codex package matches the pinned tree.
- The 1005-only example missed rounding the final amount to nearest. Adding 1006 → 906 exposed it. Reversing the price policy failed both stage checks. Replay distinguishes an unauthorized correct guess from an answered decision. See [measurements](../measurements.md).
- Step 3 adds [private conditional replies](../../evals/README.md#conditional-replies), grouped answer IDs and review stops. Case 25 matched 6 of 10 historical transcripts from iteration 199. Runs 3, 5, 6 and 8 required review. Case 27 has only synthetic wording coverage. Record routing failures as evaluator failures and review legitimate questions before labelling them unnecessary.
- `e12ae6f` captured turn evidence and Git history for offline replay. `7e08df2` added suite previews, shared checks, mutation reference reuse and separate timings. `59a0c01` recorded the plan and [evaluation decisions](../decisions/evals/).

## Remaining work and limits

- After the Claude baseline, run the Codex one. Then probe recovery and failures (6). Keep the product fixed at `bfaf50b` (plugin 0.23.0, delegate 0.19.0). The [held-decisions plan](delegate-held-decisions.md) stays paused after its first step.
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
