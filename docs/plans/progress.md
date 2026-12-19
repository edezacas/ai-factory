# Delegate evaluation progress

**Last updated** · 2026-12-19 · Branch `delegate-eval-baseline` · [Evaluation plan](delegate-eval-baseline.md)

**Resume at step 2 — observe each turn and replay evidence offline.** Step 1 is complete. No step 2 code has been written. The last implementation commit is `7e08df2`, pushed to `origin/delegate-eval-baseline`. The current handoff edits are documentation only.

## Next action

Start with an offline test in [the runner tests](../../evals/run.test.mjs). Use the simulated client to distinguish a commit made before a user reply from one made after it. Capture the initial Git state and the state at each turn boundary in [the conversation loop](../../evals/run.mjs) before sending the next reply. Replay the check from saved evidence without calling either model. Use the remaining acceptance examples in step 2 to guide the next tests.

## Completed and verified

- `59a0c01` recorded the six-step plan and [evaluation decisions](../decisions/evals/). Reproducible scenarios can justify an iteration. Field observations still inform costs, failure rates and new regression cases.
- `7e08df2` added suite selection, offline previews, shared checks, per-run mutation reference reuse, separate timings and judge usage. The initial `delegate/decisions` suite selects cases 5, 25 and 26. The baseline will use scenarios A, B and C from step 4.
- At that implementation revision, 75 offline tests passed in 7.25 s with `CODEX_BIN=/usr/bin/codex npm test`. Package freshness and whitespace checks passed. All 25 cases and 126 checks expanded identically to the previous revision. Replaying case 8 from iteration 201 reproduced all eight check outcomes. See [measurements](../measurements.md).

## Remaining work and limits

- After step 2, add conditional replies (3), calibrate the three scenarios (4), establish the Codex baseline (5), then probe recovery and failures (6).
- No live evaluations have run for this plan. Ask the user before spending tokens on them. The preview below is offline. Removing `--dry-run` schedules nine real agent runs.
- Keep the product fixed at `bfaf50b` (plugin 0.23.0, delegate 0.19.0). The [held-decisions plan](delegate-held-decisions.md) remains paused after its first step. Its proposed state file and changes to production scripts are outside this work.
- The binary comparison rule remains open. Keep the existing evidence convention until the user agrees to a replacement. Set token budgets after measuring the baseline.

## Offline checks

```bash
git status -sb
node evals/run.mjs --suite delegate/decisions --dry-run
npm test
node scripts/build.mjs --check
git diff --check
```
