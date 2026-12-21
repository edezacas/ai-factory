# Hands-off development

**Branch** `hands-off` from `master` at `f4b8615`. **Last completed** H1. **Next** H2 in [PLAN.md](PLAN.md).

This file is the handoff for building the skill. No installed `hands-off` entry point exists yet. The [behaviour](docs/hands-off.md), [implementation spec](docs/hands-off/SPEC.md) and [decisions](docs/decisions/hands-off/) are independent of any chat or client.

## Resume here

1. Read `AGENTS.md`. Check `git status -sb` and `git log -3 --oneline` against this handoff. Preserve any work in progress.
2. Read [the eval guide](evals/README.md) and [the observation contract](docs/hands-off/SPEC.md#how-to-observe-the-workflow).
3. Start H2 with a failing offline case in [the worktree tests](skills/productivity/hands-off/evals/worktrees.test.mjs). Stage one version of a file and leave another in the working tree. Change only the staged bytes while keeping the same status and final file. The current snapshot cannot distinguish these states. Also cover untracked contents and two jobs sharing a repository.

H4 can proceed independently. Keep `delegate`'s supervised behaviour intact. Do not rely on an agent ID or a previous session's transcript.

## Completed

- **H1, 2026-12-21.** [Turn snapshots](evals/evidence.mjs) now record registered worktrees, branches and commit IDs. Two disposable Git histories produce the same 915-cent result. Replay rejects the one committed before the private answer and accepts the one committed afterwards. This tests the evaluator. It does not exercise a live agent or demonstrate parallel execution.
- The [implementation spec](docs/hands-off/SPEC.md) maps the existing runner, build, client and stage constraints to the remaining tasks. The runner still grades the initial checkout. H3 must address this before live worktree evaluations.

## Open before H5

- Does job recovery need to span different clones or only clients sharing one local repository?
- If a required check already fails at the base, should the agent continue isolated work and withhold verified delivery, or stop before implementing?

Neither question blocks H2. Proposed experiments and limits are in [open design questions](docs/hands-off/SPEC.md#open-design-questions).

## Verification

```sh
node --test skills/productivity/hands-off/evals/worktrees.test.mjs
node scripts/build.mjs --check
npm test
```

H1 passed both focused tests, the build check and all 165 offline tests. On the development machine, the sandbox blocked Node spawning Git with `EPERM`. The suite passed with Git subprocesses allowed and `CODEX_BIN=/usr/bin/codex`. No live runs or dependency-based calibration were performed.

At handoff, update the completed ID, next action, pending decisions and verification results here. Remove finished items from [PLAN.md](PLAN.md). Keep private transcripts, local run artifacts and credentials out of Git.
