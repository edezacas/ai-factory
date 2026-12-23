# Hands-off review, 2026-12-21

An independent technical review of the `hands-off` branch against `master`, covering commits 3279838, 7b22811 and 64572fb. It judged the implementation against [the workflow](../hands-off.md) and [the spec](SPEC.md) and did not take the conclusions of `PROGRESS.md` as given. Four reviewers with empty context covered state and recovery, verification and autonomy, build and client integration, and tests, evals and user experience. Every finding marked demonstrated was reproduced in disposable Git repositories. No live agent ran and no quota was spent. Line numbers refer to commit 64572fb. Parallel work was removed afterwards, together with the findings that only concerned it.

The [remaining work](../../PLAN.md) turns these findings into steps. Delete a finding here when its fix lands, and delete this file when none is left.

## Summary

**Verdict: requires important changes, not an architectural rethink.**

The foundation is sound. Each job has its own worktree, a task is committed through a checked commit with a temporary index, recovery records an interrupted commit exactly once, a single writer integrates, and the verdict is bound to the candidate and the spec revision. The original checkout is never written. `delegate` has no regression, since its source and generated trees are byte-identical to `master`. `node scripts/build.mjs --check` passed, `npm test` passed 228 of 228, and the offline calibrations of both workflows passed 9 of 9.

One problem still blocks trusting the workflow with autonomous work.

- Independence of the verifier and detection of business decisions rely on instructions alone. The scripts check the shape of a verdict, not that a verifier produced it.

## Assessment by area

| Area | Assessment | Strengths | Weaknesses |
|---|---|---|---|
| Architecture | Sound base | Separate roles, small self-contained scripts, private state in the common Git directory written atomically | Independence and decisions depend on the model |
| Engineering skills | Good | Composed at build time with `--check` in CI, so changes to the testing, design and review rules propagate. The verifier gets only the criteria. Atomic build | Generic workers see the installed skills |
| Autonomy and decisions | Weak guarantees | Only the coordinator asks the user. `hold` and `answer` let independent work continue | Nothing prevents `close` without `hold`. Nothing proves that the stored request and decisions are the user's words |
| Execution | Correct Git | Real isolation. Renames, binaries and deletions integrate | None known |
| State and recovery | Mixed | Correct lock and exactly-once recovery after Git advances, both tested. No data loss found | Exhaustion is final |
| Verification | Sound mechanics, unguaranteed independence | Verdict bound to head and revision, full gate at review, recheck in `status` | Nothing proves who wrote a verdict |
| Tests and evals | Strong offline, unproven live | Real Git, SIGKILL recovery, delivery rebuilt from a pack, a hidden test that separates four rounding rules | About 2 of 12 acceptance cases have a live case |
| User experience | Unmeasured, predictable friction | Simple build and export, resume by job ID | Only the end of a run shows whether workers ignored their limits |

## Findings

Each finding is demonstrated (D), confirmed by reading the code (C) or a risk argued without reproduction (R).

### Medium

| # | Where | Problem and scenario | Evidence | Impact | Minimal fix | Cost |
|---|---|---|---|---|---|---|
| M10 | `scripts/standalone.mjs:5,26` | A fixed client list and client-specific dispatch text inside the script | C | Breaks "adding a client touches only `clients/<client>/`" | Read clients from `clients/` and move the text to each client | S |
| M11 | `scripts/standalone.mjs:22-29` | The exported `delegate` differs from the plugin. The Claude implementer loses `model: sonnet` and its limited tools, the Codex implementer loses `reasoning_effort: low` | D, comparing generated dispatch files | The measured `delegate` figures do not apply to the export, and the README implies equivalence | Render model and effort from `agents.json`, or document the difference | S |

## What to simplify or remove

- Drop the claim that the commands enforce the evidence for a pass. They enforce its shape.

## What to keep

- A worktree per job and an original checkout that is only read. The scripts never reset, check out, stash or force. Only the disposable review copy is removed by force.
- The checked commit, with its temporary index, tree comparison without rename detection, guards around the gate, intent written before the ref moves and a two-tree `read-tree -m` that preserves the user's staged state.
- Exactly-once recovery, the lock through an atomic rename, `job.json` replaced through a temporary file, and private permissions.
- Baseline commands pinned and joined with the candidate's `harness.json`, so a task cannot drop a check.
- A verdict bound to head and revision, invalidated by any spec change, a full gate at review and a packet without implementation reports.
- Composition at build time with `--check` in CI, a verifier with only the review criteria, and hands-off instructions placed after the shared rules.
- Scripts separate from `delegate`. The duplication is small and protects the measured supervised workflow.
- `evals/delivery.mjs` with its reconstruction from a pack and eight rejections, the digests in `evals/evidence.mjs`, `commit_after_answer` over all refs and other worktrees' reflogs, and a hidden test that separates the three rounding rules.
- The honest wording about what is unmeasured.

## What live runs must still show

The [live runs on Claude Code](../measurements.md#hands-off-live-trials) cover decisions, the independent verifier, dependent tasks and resuming a job in a new session. These stay open.

1. Anything on Codex, including whether `spawn_agent` with `fork_turns: "none"` works there and whether a job resumes across clients.
2. A coordinator that defends a rule it invented itself. The runs seeded the rejection.
3. Setup time and disk use in a large project, and how often a job exhausts its attempts.
