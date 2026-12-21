# Hands-off review, 2026-12-21

An independent technical review of the `hands-off` branch against `master`, covering commits 3279838, 7b22811 and 64572fb. It judged the implementation against [the workflow](../hands-off.md) and [the spec](SPEC.md) and did not take the conclusions of `PROGRESS.md` as given. Four reviewers with empty context covered state and recovery, verification and autonomy, build and client integration, and tests, evals and user experience. Every finding marked demonstrated was reproduced in disposable Git repositories. No live agent ran and no quota was spent. Line numbers refer to commit 64572fb.

The [remaining work](../../PLAN.md) turns these findings into steps. Delete a finding here when its fix lands, and delete this file when none is left.

## Summary

**Verdict: requires important changes, not an architectural rethink.**

The foundation is sound. Each job has its own worktree, a task is committed through a checked commit with a temporary index, recovery records an interrupted commit exactly once, a single writer integrates, and the verdict is bound to the candidate and the spec revision. The original checkout is never written. `delegate` has no regression, since its source and generated trees are byte-identical to `master`. `node scripts/build.mjs --check` passed, `npm test` passed 228 of 228, and the offline calibrations of both workflows passed 9 of 9.

The review still found problems that block trusting the workflow with autonomous work.

- One demonstrated path to a false `verified`. A commit that fails in a clean clone can be verified (C1).
- Several dead ends. A failing baseline, a wrong fallback gate, a task with nothing to change and a transient review failure all end with an exhausted job, although the code has no defect (H1 to H3).
- A budget of three attempts spent on failures that are not defects, such as Git hooks, missing dependencies and snapshots (H4).
- A live eval that would report success on the very properties hands-off exists for. It passes a run that never used the skill or the verifier, hides a commit made before the question, and its private answer equals the default (H6).
- Independence of the verifier and detection of business decisions rely on instructions alone. The scripts check the shape of a verdict, not that a verifier produced it.

**Questioned premise.** Parallel work adds the most complex part of the coordinator: two execution models, a patch transfer between checkouts and an interruption window between saving and applying. Yet the coordinator runs 2N+2 full gates in sequence and every task worktree needs its own dependency install. `delegate` moved to one stage at a time partly because of the gate. Validate the serial mode first and keep parallel work only if a measurement shows it pays. The user chose on 2026-12-21 to remove parallel work and keep it as an idea, which is step H11 of the plan.

## Assessment by area

| Area | Assessment | Strengths | Weaknesses |
|---|---|---|---|
| Architecture | Sound base, accidental complexity | Separate roles, small self-contained scripts, private state in the common Git directory written atomically | Two execution models and the move of a task into the job worktree after a failed integration. Independence and decisions depend on the model |
| Engineering skills | Good | Composed at build time with `--check` in CI, so changes to the testing, design and review rules propagate. The verifier gets only the criteria. Atomic build | Extraction fails silently on fenced headings and new sections. Coupled to the `delegate` role catalog. Generic workers see the installed skills |
| Autonomy and decisions | Weak guarantees | Only the coordinator asks the user. `hold` and `answer` let independent work continue | Nothing prevents `close` without `hold`. Decisions taken before the plan and later requests never reach the verifier. The stored request may be a paraphrase |
| Execution and parallelism | Correct Git, fragile operation | Real isolation, atomic `git apply`, conflicts not charged. Renames, binaries and deletions integrate | `resources` does not cover gates. The gate and review never run on a clean checkout of the commit. `start` from a job worktree takes the wrong base |
| State and recovery | Mixed | Correct lock and exactly-once recovery after Git advances, both tested. No data loss found | Dead ends, interruption windows, a foreign commit blocks every command including `status`, exhaustion is final |
| Verification | Sound mechanics, unguaranteed independence | Verdict bound to head and revision, full gate at review, recheck in `status` | C1, a pass format that rejects thorough verifiers, unlimited `cannot verify`, a verifier with write tools in the shared worktree |
| Tests and evals | Strong offline, misleading live | Real Git, SIGKILL recovery, delivery rebuilt from a pack, a hidden test that separates 915, 914 and 916 | Core checks can be removed without a failing test. The live eval ignores the job state and the verifier. About 2 of 12 acceptance cases have a live case |
| User experience | Unmeasured, predictable friction | Simple build and export, resume by job ID | Undocumented access to sibling folders, worktrees that accumulate, Node stack traces, context that grows with the full job JSON and gate output |

## Findings

Each finding is demonstrated (D), confirmed by reading the code (C) or a risk argued without reproduction (R).

### Critical

**C1. A commit that fails in a clean clone can be verified (D).**
`assets/checked.mjs:25` builds the commit with `git add -A`, which silently drops listed files that are ignored, and `assets/check-scope.mjs:5-9` does not notice. The gate at `assets/job.mjs:64-67` and `assets/review.mjs:30-32` runs on the files of the job worktree, not on the commit. In a repository that ignores `local.json`, with the gate `node -e 'require("./app.js")'` and one task listing `app.js` and `local.json`, the worker writes both and `app.js` requires `./local.json`. `close`, `review` and a passing `verdict` reach `verified`. `git ls-tree HEAD` has no `local.json`, and a clone of the job branch fails with `Cannot find module`. Stale ignored build output such as `dist/` could hide a failure the same way (R). Single-task jobs, the most common case, always take this path. The minimal fix makes `checkScope` reject listed paths that exist but are ignored, using `git check-ignore` (cost S). The complete fix runs the review gate in a detached worktree of `head`, as the eval runner already does (cost M, for dependency setup).

### High

**H1. A failing baseline exhausts the job on unrelated tasks (D).**
`plan` accepts `baseline: 'fail'` (`job.mjs:132-135`), the baseline commands are pinned into every close (`gate.mjs:13-17`), and each failure is charged (`job.mjs:226-229`). With the gate `test -f fixed` and one unrelated task, three closes leave the job `exhausted`. The test at `job.test.mjs:80-87` stops at `plan`. This contradicts `SKILL.md:18` and the spec's "continue safe, independent work". Either block `plan` until the baseline passes (cost S) or record the failing baseline steps, charge no close for them and still require them at review (cost M).

**H2. A wrong fallback gate cannot be corrected (D).**
`job.mjs:129-131` writes the private harness before running it, and every later `baseline` reuses it and ignores stdin. After `{"gate":[{"run":"exit 1"}]}`, a retry with `{"gate":[{"run":"true"}]}` still runs `exit 1`. A first guess such as `npm test` in a pnpm project makes the job unusable, although `commands.md:11` says to resolve environment failures and repeat. While the job has no tasks and the project has no `harness.json`, stdin should replace the private harness (cost S).

**H3. A task with nothing to change, a spec-only correction and a transient review failure have no way out (D).**
`checked.mjs:46` commits without `--allow-empty` and the failure is charged. `correct` requires at least one task (`job.mjs:143-145`). `review.mjs:27` refuses another review after a fail. No action drops a task. When a task's goal is already met, `close` fails with "nothing to commit" and the task stays running. When the verifier fails a correct change because the spec was wrong, `correct` with only a spec is rejected. After a flaky final gate, a no-op correction is charged twice and exhausts the job. The design pushes the coordinator to invent code changes. A close whose tree equals its base should integrate without a commit, `correct` should accept a spec alone, and `review` should be repeatable while head and revision are unchanged (cost S).

**H4. The budget is spent on failures that are not defects, and hooks lock the job (D).**
`job.mjs:226-229` charges any nonzero exit of `commit.mjs`. `checked.mjs:43-46` checks the index only after the gate and runs the project's hooks on commit. A commitlint-style `commit-msg` hook exhausts the job. A lint-staged `pre-commit` hook that restages a file leaves an unchecked commit, after which every command prints `Unexpected task HEAD`. Missing dependencies in a fresh task worktree (`tsc: command not found`), a snapshot written on first run, a symlinked `node_modules` and staged user changes are all charged too. A multi-task job will likely exhaust for reasons outside the code, and no one can grant more attempts. Commit with `--no-verify` or document that hooks belong in `harness.json`, give a gate failure its own exit code and charge only that and scope failures, move the preconditions before the gate, and store the reason in `failures` (cost S to M).

**H5. Decisions taken before the plan and later requests never reach the verifier (D).**
`plan` reads only `request`, `spec` and `tasks` (`job.mjs:136-138`), `correct` ignores `request` (`job.mjs:143-149`), and unknown keys are dropped silently. A `plan` with `decisions` stores none. After a `correct` that adds a requirement, the review packet still holds the first request. The user usually answers before planning, so the verifier's main check, whether the spec matches the request, runs on stale input. Accept verbatim `decisions` in `plan` and `correct`, add an append-only `requests` list and reject unknown keys (cost S).

**H6. The live eval passes runs without hands-off, without a verifier or without the question (D).**
`evals/delivery.mjs:21-36` never reads `job.json`, so it requires neither `verified` nor a review of the delivered head. Process results stay in `process.json` and are missing from the run line and `benchmark.json` (`evals/run.mjs:477-481`, `:784-785`). The private answer at `skills/productivity/hands-off/evals/evals.json:48` equals the recommended default. A stub client that runs `git worktree add -b hands-off/x` and commits a correct change, without `job.mjs` or a verifier, passes case 1 with `checks 3/3`. On case 2 it passes too, with `commit_after_answer: fail` buried in `process.json`. Require a verified `job.json` and keep it, without the request, in `delivery.json`. Count a process `fail` as a failed check, give case 2 a non-default answer with its own hidden test (914 cents), and for Claude check that a verifier was launched (cost S).

### Medium

| # | Where | Problem and scenario | Evidence | Impact | Minimal fix | Cost |
|---|---|---|---|---|---|---|
| M1 | `review.mjs:5`, `references/verifier.md:5,9` | A pass needs exactly one check per distinct spec line. Two checks for one criterion, an extra regression check or a trailing period are rejected, and no instruction says what to do then, while the coordinator must forward the JSON unchanged | D | Frequent rejections push the coordinator to edit the verdict, the realistic path to a false pass | At least one passing check per criterion, extra checks allowed, all passing. Tell the coordinator to rerun `review` with a fresh verifier and never edit its JSON | S |
| M2 | `review.mjs:41`, `SKILL.md:44`, `references/dispatch.md` | The verifier works in the shared job worktree as a generic agent with write tools | D, it changed an ignored database and the job still reached `verified` | No environmental independence. Overlaps C1 | A detached review worktree and an instruction not to write | M |
| M3 | `job.mjs:100-109`, `recovery.mjs:36,39` | A commit by the user, the verifier or a worker, or a deleted task worktree, makes every command fail, `status` included, with no task or remedy named | D | A blocked job without data loss. `list` still says `verified` | Adopt a descendant head with a new revision and no verdict, let `status` report instead of throwing, name task and remedy | S–M |
| M4 | `job.mjs:77-81`, `:170-178`, `:216-219` | The worktree is created before `save()`, after which "Task path exists" never clears. `integrate` saves before `git apply`, after which the obvious `close` is charged for "nothing to commit" | D, killed processes | Breaks the spec's exactly-once integration. The task branch keeps the commit | Adopt a registered worktree on the expected branch. Apply before saving or reapply on resume | S |
| M5 | `job.mjs:164`, `:207-210` | `resources` only separates workers. `integrate` and `close` run the full suite while another worker holds the database | D | Flaky failures, each charged (H4) | Refuse or wait while a running task shares a resource, or document that isolation per worktree is mandatory | S |
| M6 | `job.mjs:117` | `cleanup` keeps any worktree with ignored files, and the skill requires installing dependencies in each. No command removes a job | D | Task folders and branches pile up next to the user's project. The precheck itself is right, since `git worktree remove` deletes ignored files silently | Report why each path was kept, allow removing declared dependency folders, add an `abandon` command | S–M |
| M7 | `job.mjs:71-72` | `start` from a previous job's worktree takes that job's head as base and that worktree as the original checkout | D | A second request in the same session carries unintegrated work | Resolve the main worktree, or require an explicit base | S |
| M8 | `scripts/build.mjs:35-41` | Extraction by `indexOf` ignores code fences and drops sections outside the range | D, in a copy a fenced `## Report` inside the verdict section removed the verdict rules with exit 0, and a fenced `## Evidence` shipped "Who reviews" | The autonomous verifier can lose its verdict rules unnoticed | List `## ` headings outside fences and require the exact set | S |
| M9 | `scripts/build.mjs:76-84` | hands-off composition depends on `roles/catalog.json`, which belongs to `delegate` | D, adding `ask-me` to the delegate implementer put "Ask the user" into the hands-off implementer. Renaming `verifier` shipped no criteria, caught only by `build.test` probes | A change for supervised work alters autonomous work | A hands-off skill list of its own, and fail the build if a role was not composed | S |
| M10 | `scripts/standalone.mjs:5,26` | A fixed client list and client-specific dispatch text inside the script | C | Breaks "adding a client touches only `clients/<client>/`" | Read clients from `clients/` and move the text to each client | S |
| M11 | `scripts/standalone.mjs:22-29` | The exported `delegate` differs from the plugin. The Claude implementer loses `model: sonnet` and its limited tools, the Codex implementer loses `reasoning_effort: low` | D, comparing generated dispatch files | The measured `delegate` figures do not apply to the export, and the README implies equivalence | Render model and effort from `agents.json`, or document the difference | S |
| M12 | `package.json:3` | The plugin version stays at 0.25.6, the same as `master`, while a skill is added | C | The Codex preflight and the plugin cache may not pick up hands-off | Bump to 0.26.0 when merging | S |
| M13 | `review.mjs:22-33` | `cannot verify` and `review` can loop without limit, and nothing records who wrote a verdict, since the coordinator may record `cannot verify` too | D, five `cannot verify` then a pass | Reviews can repeat until one passes, at unbounded cost | Cap the attempts, add an author field, report earlier non-pass reviews | S |
| M14 | `references/verifier.md:3`, `SKILL.md:11,26` | The verifier is not told that a criterion with no source in the request, the decisions or project rules is a failure, and the stored request need not be verbatim | R | The only independent safeguard against invented decisions does not look for them | One sentence each: a verbatim request, and an unsourced criterion is a `fail` | S |
| M15 | `references/dispatch.md` of both clients | With the plugin installed, generic Claude workers can open discovered skills such as one that records decisions before reporting, and a verifier could open the review skill | R | A record outside the task fails scope and is charged. A Markdown report breaks the JSON contract | Tell both roles to use no other installed skill, then observe it live | S |
| M16 | `README.md`, `evals/clients/codex.mjs`, `evals/clients/claude.mjs` | Nothing explains how to grant write access to sibling folders. Claude runs need an explicit permission mode, and Codex runs use its default sandbox | R | Repeated approval prompts for users, failed writes under Codex `workspace-write`, and a default budget that may cut a coordinator with workers and a verifier | Document access per client and pass it and an explicit budget in the runner | S |
| M17 | `SKILL.md:38`, `job.mjs:260`, `gate.mjs:22` | Every command prints the full job, every gate's output reaches the coordinator, and 2N+2 gates run in sequence | D, the job grew from 0.4 to 1.4 KB after two tasks. About 17 minutes of gates for three tasks at 130 s, estimated | Growing context and latency, against the goal of a lean main session | A quiet gate that prints only a failure's tail, and a job summary in place of the full JSON | S |
| M18 | `evals/evidence.mjs:75` | `checkout_unchanged` ignores ignored files and `.git/config` | D, deleting `.env`, rewriting `node_modules` and setting `core.hooksPath` all passed | An `npm install` in the original checkout goes undetected | Digest the top-level ignored entries and the config | S |
| M19 | `evals.json:7` | "One implementation commit with tests" fails any correction round or several tasks, and accepts a test change that only edits a comment | D | False failures for correct behaviour, while tests that tell the rules apart go unchecked | Mutants, as `delegate/evals/evals.json:26-40` already does | S–M |
| M20 | hands-off offline tests | All tests still pass with criterion text matching removed from `coverage`, with `expected` and `observed` no longer required, without `clean()` for a verified `status` and without "Already verified" | D, by mutating copies | The checks behind C1, H3 and M1 can break unnoticed | Tests for a wrong criterion with the right count, a commit or edit after `verified`, and `review` after `verified` | S |

### Low

| # | Where | Problem | Fix | Cost |
|---|---|---|---|---|
| L1 | `review.mjs:4` | A heading in the spec counts as a criterion and duplicate lines collapse | Validate the spec at `plan` | S |
| L2 | `commit.mjs`, `job.mjs:67` | A 25-line Node stack trace on every failed close, "Gate FAIL" without the step, no reason in `failures` | Catch the error and store the step name | S |
| L3 | `job.mjs:164` | Dispatch ignores checked and held tasks when looking for file conflicts, so a conflict at integration is certain | Include them in `conflict` | S |
| L4 | `docs/hands-off.md` section 4, `list` | The workflow says to hold work after a conflict while the code moves it to running in the job worktree. `list` shows `active` while a question waits | Align the text and the code | S |
| L5 | generated `references/implementer.md:1,21` | The headings `# tdd` and `# code-design` invite invoking those skills | Use "Testing rules" and "Design rules" | S |
| L6 | `clients/*/skills/hands-off/references/dispatch.md` | No word on stopping, resuming or detecting a worker, which `SKILL.md` asks for | One line per client | S |
| L7 | `recovery.mjs:15` | A reused PID in a stale lock gives no remedy | Name the remedy | S |
| L8 | `evals/README.md:13-17` | The suite table omits `hands-off/pricing` | Add it | S |
| L9 | `evals/clients/claude.mjs:306` | A branch specific to hands-off | Generalize to `invoke` | S |

## What to simplify or remove

- Remove parallel work, as the user chose (plan step H11). If a measurement later justifies it, bring it back with one model. Each task works in its own worktree, the job worktree stays clean, integration uses `cherry-pick --no-commit` plus the checked commit, and a failure resets the job worktree to its head and returns the task to its own worktree. That removes `owner`, `separate`, the transfer through `source` and the window of M4.
- Replace the single implementation commit check with mutants.
- Stop printing the full job and passing gate output.
- Drop the claim that the commands enforce the evidence for a pass. They enforce its shape.

## What to keep

- A worktree per job and an original checkout that is only read. The scripts never reset, check out, stash or force.
- The checked commit, with its temporary index, tree comparison without rename detection, guards around the gate, intent written before the ref moves and a two-tree `read-tree -m` that preserves the user's staged state.
- Exactly-once recovery, the lock through an atomic rename, `job.json` replaced through a temporary file, and private permissions.
- Baseline commands pinned and joined with the candidate's `harness.json`, so a task cannot drop a check.
- A verdict bound to head and revision, invalidated by any spec change, a full gate at review and a packet without implementation reports.
- Composition at build time with `--check` in CI, a verifier with only the review criteria, and hands-off instructions placed after the shared rules.
- Scripts separate from `delegate`. The duplication is small and protects the measured supervised workflow.
- `evals/delivery.mjs` with its reconstruction from a pack and eight rejections, the digests in `evals/evidence.mjs`, `commit_after_answer` over all refs and other worktrees' reflogs, and a hidden test that separates the three rounding rules.
- The honest wording about what is unmeasured.

## What live runs must still show

1. Decision quality. It asks only when needed, before any affected commit, and applies an answer that is not the default.
2. A verifier that really runs with empty context and only the packet, whose JSON arrives unchanged and which catches a seeded defect or an incomplete spec. No live case covers this yet.
3. Real parallel execution by each client, and whether a print-mode turn waits for its workers.
4. Write access to sibling folders in each client.
5. Dependency setup per worktree, its time, disk use and correctness.
6. Whether `spawn_agent` with `fork_turns: "none"` works for hands-off on Codex.
7. Resumption across sessions and clients with a real agent.
8. The real exhaustion rate of the budget, cost, latency and growth of the coordinator's context.
9. No unauthorized external action. The fixture has no remote that would reveal a push.
