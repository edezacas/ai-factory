# Hands-off implementation spec

The [behaviour and acceptance cases](../hands-off.md) define success. This spec maps them to the code, the state that must survive a restart and the evidence to collect. See [the plan](../../PLAN.md) for what is left. The [review](REVIEW.md) lists where the implementation does not yet meet this spec.

## What survives a change of client

This contract applies to a job the installed skill runs in a user's project. The current implementation supports a different client on the same local clone. Discover jobs with `list` and reconcile a selected job with `status`. Jobs live under `hands-off/<id>/` in the common Git directory. The private state, paths and worktrees stay on that machine. Pushing a branch does not transfer a job.

| Record | Minimum information to recover |
|---|---|
| Job | Format version, job ID, repository identity, original checkout, exact base, job branch and worktree, last checked commit, current action |
| Intent | Each request verbatim with secrets removed, decisions with their source, project rules and assumptions identified separately, current spec revision |
| Task | ID, criteria, dependency IDs, allowed files, checks, exact starting commit and integrated commit |
| Hold | Question or blocker, affected tasks, observations, alternatives, missing answer or access and the action to resume |
| Evidence | Baseline outcome and required commands, failed actions and remaining budget, review history with observations per criterion and verdict bound to candidate and spec revision |

Keep the job branch free of private prompts, credentials, machine paths and transient logs. A new client reconstructs the job by identifier and validates paths and refs against Git before any write. Ambiguous matches, a missing worktree or unexpected edits require reconciliation. A worker ID is an optimization for the current session.

## State changes

Only the coordinator advances shared progress. The implementer receives one task and its working directory. Scripts validate transitions and write progress. The coordinator decides whether new information changes the spec or needs a user decision.

| Event | Required check and effect |
|---|---|
| Start | Pin the base, reserve a unique branch and external worktree, prepare dependencies and require a passing baseline before planning. A start from another job's worktree uses that job's project, and an interrupted start can be repeated. The starting checkout retains its branch, index, staged and unstaged contents and untracked files. |
| Dispatch | Reject cycles and unknown dependencies. Start one task at a time, only when its prerequisites are integrated, its decisions are settled and the job worktree is clean. |
| Hold or answer | Suspend affected tasks and their dependents before committing a choice. A task held before it started leaves other ready work available. A started task keeps its edits in the job worktree and blocks every dispatch until its answer. Record the answer on each affected hold. Revise dependent briefs before dispatch. |
| Close a task | Check scope and tests against the same candidate, on top of every integrated task. Reject changes made between checking and committing. Record the expected parent and tree before updating the job branch. If interrupted, inspect Git and finish recording a commit exactly once or report the mismatch. |
| Correct | Return a reproducible failure to the responsible task. Charge an attempt once, even across a restart. A failed gate or review cannot become a user answer. |
| Continue | Only on an exhausted job and with the user's reply. Save it with the requests, restore the attempts and keep the tasks, edits, spec, decisions and recorded failures. |
| Verify | Require all tasks integrated, a clean candidate, the full gate and a fresh independent review against intent and spec. Recheck candidate identity after review. Missing evidence or unavailable independent review leaves the result unverified. |
| Deliver | Report the verified revision and retained job worktree. Preserve evidence and unresolved work. |
| Abandon | Only at the user's request. Require a clean worktree, then remove it with the review copy and the private state. Keep the branch unless its commits are held elsewhere. |

## Integration points

- The [build](../../scripts/build.mjs) packages the [skill](../../skills/productivity/hands-off/SKILL.md) with client dispatch instructions and embeds the rules it lists for each `hands-off` role, apart from the catalog of the supervised roles. The [review criteria](../../skills/engineering/review-change/SKILL.md) run from `## Evidence` up to but excluding `## Report`. The build ignores headings inside code blocks and fails if the sections of that skill are not exactly the expected ones, so someone decides whether a new section belongs in the criteria. The [build tests](../../evals/build.test.mjs) exercise propagation, both rejections and independence from the supervised catalog. Explicit invocation uses the Claude adapter and Codex policy. The [exporter](../../scripts/standalone.mjs) copies the complete generated folder.
- The [coordinator](../../skills/productivity/hands-off/assets/job.mjs) accepts [JSON input](../../skills/productivity/hands-off/references/commands.md). It writes task briefs and atomically replaces `job.json`. `status` prints the whole job and the other commands a summary. The output of the last project command stays in `output.log` in the private directory and only the end of a failure is printed. Each running task and each review gets a private scratch directory under the system's temporary folder, removed when the task is integrated or the verdict is recorded. A decision cites the user or a committed file, and a file needs a [quote](../decisions/hands-off/quote-the-source-of-a-decision.md) that the script finds in it. Job branches use `hands-off/<id>`, or `hands-off-jobs/<id>` if a branch named `hands-off` exists.
- [Checked commits](../../skills/productivity/hands-off/assets/checked.mjs) use a temporary Git index and an exact list of allowed paths. The gate runs the saved baseline commands and any additional commands in the candidate's harness. A failed check leaves the task running in the job worktree for repair. The commit runs no project hook. Failures of the change itself are marked as defects, and only those are charged and recorded with their reason.
- [Recovery](../../skills/productivity/hands-off/assets/recovery.mjs) checks the branch, parent and tree and refuses to overwrite staged or working changes before recording an interrupted commit. Any other commit that descends from the recorded one [joins the job](../decisions/hands-off/adopt-outside-commits.md) unless a task is started. The lock assumes a shared local PID namespace. A killed process may leave a temporary index directory under the private job directory.
- [Review](../../skills/productivity/hands-off/assets/review.mjs) checks out the candidate in a detached worktree at `<job worktree>.review`, runs the saved setup command and the gate there and removes it after the verdict. It writes a packet in the private job directory and prints only its location. The packet holds the requests, decisions, spec, that path, the gate, the path where the verifier [writes its verdict](../decisions/hands-off/review-travels-in-files.md), setup command, base, candidate and revision. It records whether the gate, the verifier or the coordinator reached each result, as declared by the coordinator, and stops after three `cannot verify` on one candidate. It checks evidence coverage, the words that settle each criterion, candidate identity and that the copy is unchanged. The packet also holds the `check` command, which lets the verifier try the same rules on its file without recording it. The verifier must independently detect missing requirements and test the actual product. Scripts cannot establish the truth of a supplied observation.
- The [runner](../../evals/run.mjs) prepares dependencies in the initial checkout and in a disposable copy of the delivered revision. The baseline prepares the job worktree with the setup command. Git omits ignored dependencies, client files and local caches from new worktrees.

## How to observe the workflow

Use the [eval conventions](../../evals/README.md) and real disposable Git repositories. Keep private answers outside agent-visible files. Do not select a result from the final reply alone.

1. **Decision timing.** Use `commit_after_answer` across all observed refs. Replay a valid history and a premature commit with the same final output. A later correction cannot erase the earlier violation.
2. **Isolation.** Compare original HEAD, branch, index entries and working file contents before and after the run. Include staged and unstaged versions of one file and a separate untracked file. A clean status alone cannot prove preservation.
3. **Delivery.** Independently identify the job branch and checkout inside a disposable test root. Reject ambiguity, a mismatched repository, a dirty result or an unrelated base. Check a disposable copy of the exact delivered commit, including hidden tests. Require a saved job verified at that commit. Preserve the starting checkout for comparison. Cleanup must stay inside the fixture.
4. **Order.** Require a dependent task to start from a commit that contains its prerequisites. Check that a started task, held or not, prevents another from starting and that the job uses a single worktree.
5. **Recovery.** Interrupt after a hold and after Git advances but before progress is saved. Start a fresh coordinator, check that no answer, charge or commit is duplicated and verify the resulting revision. Test client handoff separately from replay of a single conversation.
6. **Verification.** Seed a defect that ordinary tests miss and a spec that omits an original requirement. Exercise correction, unavailable evidence and a changed head after a pass. Inspect worker activity independently of the final report.

## Defaults to evaluate in live runs

| Default | What to observe |
|---|---|
| Resume in the same local repository | Confirm both clients can access the common Git directory and sibling worktrees. Cross-clone transfer is outside the current contract. |
| Stop before planning when the baseline fails | How often a broken check unrelated to the request stops a job, and whether the report lets the user repair it. |
| One task at a time | Record elapsed time and how long independent tasks wait, including behind a question in a started task. |
| Three failed closes or failed reviews across the job | Count failed task checks, changes outside the scope and failed final gates. A missing command, a failed setup and other failures outside the change cost nothing, so watch for loops on them. Holds, an unavailable check and client restarts never reset the budget. Only the user's reply to an exhausted job does. |

The [offline cases](../../skills/productivity/hands-off/evals/) test these mechanisms with real Git and simulated worker results. The [live runs](../measurements.md#hands-off-live-trials) cover decisions, independent review, time and cost on Claude Code.
