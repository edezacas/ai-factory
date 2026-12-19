# Delegate evaluation progress

**Last updated** · 2026-12-19 · Branch `delegate-eval-baseline` · [Evaluation plan](delegate-eval-baseline.md)

**Resume at step 3 — answer only what the agent asks.** Steps 1 and 2 are complete. The step 2 commit is `Capture turn evidence and replay process checks offline`, directly after `089fecb`. No step 3 code has been written.

## Next action

Start with the simulated client in [the runner tests](../../evals/run.test.mjs). Ask a planning question before a checkpoint correction. Verify that only the requested planning answer is sent and the correction stays private until review. Repeat with reordered and grouped questions. Keep fixed replies working. Use the saved turn boundary in [the conversation loop](../../evals/run.mjs) to route the next reply.

## Completed and verified

- Step 2 captures the initial scope, Git history, dirty changes, plans, gate records and available actor and usage evidence before each reply. [Offline replay](../../evals/README.md) preserves the original results. The four process checks use exact replies and literal markers in controlled examples. No existing case declares them yet. Grouped answers will need a way to identify each decision.
- All 89 offline tests passed in 7.63 s. The suite preview, package freshness and whitespace checks passed. The packages, roles, clients and delegate scripts match `bfaf50b`. The simulated runs distinguished early commits, held work, early corrections and replacement workers. Replays ran with an empty PATH. Historical iteration 190 confirmed editor attribution only. See [measurements](../measurements.md).
- `59a0c01` recorded the six-step plan and [evaluation decisions](../decisions/evals/). Reproducible scenarios can justify an iteration. Field observations still inform costs, failure rates and new regression cases.
- `7e08df2` added suite selection, offline previews, shared checks, per-run mutation reference reuse, separate timings and judge usage. The initial `delegate/decisions` suite selects cases 5, 25 and 26. The baseline will use scenarios A, B and C from step 4.
- At that implementation revision, 75 offline tests passed in 7.25 s with `CODEX_BIN=/usr/bin/codex npm test`. Package freshness and whitespace checks passed. All 25 cases and 126 checks expanded identically to the previous revision. Replaying case 8 from iteration 201 reproduced all eight check outcomes. See [measurements](../measurements.md).

## Remaining work and limits

- After conditional replies (3), calibrate the three scenarios (4), establish the Codex baseline (5), then probe recovery and failures (6).
- No live evaluations have run for this plan. Ask the user before spending tokens on them. The preview below is offline. Removing `--dry-run` schedules nine real agent runs.
- Keep the product fixed at `bfaf50b` (plugin 0.23.0, delegate 0.19.0). The [held-decisions plan](delegate-held-decisions.md) remains paused after its first step. Its proposed state file and changes to production scripts are outside this work.
- The binary comparison rule remains open. Keep the existing evidence convention until the user agrees to a replacement. Set token budgets after measuring the baseline.

## Offline checks

```bash
git status -sb
node evals/run.mjs --suite delegate/decisions --dry-run
CODEX_BIN=/usr/bin/codex npm test
node scripts/build.mjs --check
git diff --check
```
