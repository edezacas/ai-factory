# Hands-off implementation spec

The [behaviour and acceptance cases](../hands-off.md) define success. This spec maps them to the code, the state that must survive a restart and the evidence to collect. See [PLAN.md](../../PLAN.md) for the next increments and [PROGRESS.md](../../PROGRESS.md) to resume development.

## What survives a change of client

The versioned `PROGRESS.md` at the repository root tracks development of the skill. The following contract applies to a job the installed skill runs in a user's project. That job must be resumable without the original chat, worker handles or a particular client.

| Record | Minimum information to recover |
|---|---|
| Job | Format version, job ID, repository identity, original checkout, exact base, integration branch and worktree, last checked integration commit, current action |
| Intent | Original request with secrets removed, subsequent user decisions and their scope, project rules and assumptions identified separately, current spec revision |
| Task | ID, criteria, dependency IDs, allowed files, checks, exclusive resources, task worktree and branch, exact starting commit, checked and integrated commits |
| Hold | Question or blocker, affected tasks, observations, alternatives, missing answer or access and the action to resume |
| Evidence | Commands, exit status, observed outcomes, revision tested, unresolved criteria, correction attempts and remaining budget, independent verdict bound to candidate and spec revision |

Keep the integration branch free of private prompts, credentials, machine paths and transient logs. A new client reconstructs the job by identifier and validates paths and refs against Git before any write. Ambiguous matches, a missing worktree or unexpected edits require reconciliation. A worker ID is an optimization for the current session.

## State changes

Only the coordinator advances shared progress. The implementer receives one task and its working directory. Scripts validate transitions and write progress. The coordinator decides whether new information changes the spec or needs a user decision.

| Event | Required check and effect |
|---|---|
| Start | Pin the base, reserve a unique branch and external worktree, prepare dependencies and record the baseline. The starting checkout retains its branch, index, staged and unstaged contents and untracked files. |
| Dispatch | Reject cycles and unknown dependencies. Start only tasks whose prerequisites are integrated and whose decisions are settled. Assign each concurrent writer an isolated checkout and resources. |
| Hold or answer | Suspend affected tasks and their dependents before committing a choice. Preserve other ready work. Record the answer once, revise affected tasks and invalidate stale checks. |
| Close a task | Check scope and tests against the same candidate. Reject changes made between checking and committing. A checked task can wait for integration. |
| Integrate | One writer records the expected prior head and the task commit before updating the job branch. Check the combined change before releasing dependents. If interrupted, inspect Git and finish recording an applied change exactly once or report the mismatch. |
| Correct | Return a reproducible failure to the responsible task. Charge an attempt once, even across a restart. A failed gate, integration or review cannot become a user answer. |
| Verify | Require all tasks integrated, a clean candidate, the full gate and a fresh independent review against intent and spec. Recheck candidate identity after review. Missing evidence or unavailable independent review leaves the result unverified. |
| Deliver | Report the verified revision and retained job worktree. Preserve evidence and unresolved work. Only remove idle, clean, owned task worktrees whose results are integrated. |

## Integration points

- **Packages.** [The build](../../scripts/build.mjs) copies each skill except its evals and writes dispatch only for `delegate`. Prototype copying common Node modules into each installed skill from one source. Verify isolated installs and generated packages. Avoid imports that assume the other skill is installed.
- **Stage scripts.** [Progress](../../skills/productivity/delegate/assets/progress.mjs) assumes a contiguous sequence of stages. [Closing](../../skills/productivity/delegate/assets/stage.mjs) links full validation to human review and counts failures until a user answer. Share the low-level checks and commit mechanics. Keep these policies separate. The [gate](../../skills/productivity/delegate/assets/gate.mjs) compares with the current HEAD, so an already committed integration needs an explicit comparison range or a full gate.
- **Clients.** Check [Claude Code](../../clients/claude-code/adapter.mjs) invocation metadata and the [Codex overlay](../../clients/codex/skills/delegate/agents/openai.yaml). Both dispatch guides and the [role catalog](../../roles/catalog.json) limit verifier launches. Exercise explicit invocation, fresh verifier context, worker working directory and role discovery outside the initial checkout. Ordinary clarification and on-demand review must retain their current behaviour.
- **Test environment.** [The runner](../../evals/run.mjs) prepares dependencies in the initial checkout. Ignored dependencies and local client files do not follow a Git checkout. Test setup in a clean linked worktree. Keep any credentials and writable caches separate from copies of project files.

## How to observe the workflow

Use the [eval conventions](../../evals/README.md) and real disposable Git repositories. Keep private answers outside agent-visible files. Do not select a result from the final reply alone.

1. **Decision timing.** Use `commit_after_answer` across all observed refs. Replay a valid history and a premature commit with the same final output. A later correction cannot erase the earlier violation.
2. **Isolation.** Compare original HEAD, branch, index entries and working file contents before and after the run. Include staged and unstaged versions of one file and a separate untracked file. A clean status alone cannot prove preservation.
3. **Delivery.** Independently identify the job branch and checkout inside a disposable test root. Reject ambiguity, a mismatched repository, a dirty result or an unrelated base. Check a disposable copy of the exact delivered commit, including hidden tests. Preserve the starting checkout for comparison. Cleanup must stay inside the fixture.
4. **Overlap.** Two independent fixture commands signal entry and each waits with a timeout for the other. Record their worktrees and commits. Require a dependent command to see both integrated results. Two registered worktrees alone cannot prove overlap. Exercise a separate serial case with a shared resource.
5. **Recovery.** Interrupt after a hold and after Git advances but before progress is saved. Start a fresh coordinator, check that no answer, charge or commit is duplicated and verify the resulting revision. Test client handoff separately from replay of a single conversation.
6. **Verification.** Seed a defect that ordinary tests miss and a spec that omits an original requirement. Exercise correction, unavailable evidence and a changed head after a pass. Inspect worker activity independently of the final report.

## Open design questions

| Question | Proposed first experiment | Needed before |
|---|---|---|
| Where can a new client resume a job? | Try private state in the same local repository, outside tracked files. Check client permissions for both the state directory and sibling worktrees. Cross-clone transfer would need a separate contract. | Persisting jobs |
| What happens on a failing baseline? | Isolate a pre-existing failure, continue unaffected checks and withhold verified delivery while a required check fails. | Starting implementation in a project with a red baseline |
| What limits apply? | Exercise two concurrent workers and a single-worker fallback. Test a finite retry allowance across task and verification failures, including a restart. Choose defaults from the observed failure modes and cost. | Scheduling and recovery |
| Which shared files should the build package? | First exercise the installed gate and scope checks from a linked worktree. Extract only common behaviour with regression tests for supervised runs. | Changing the build |
