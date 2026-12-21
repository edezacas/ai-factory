# Job commands

Run `node "<skill-dir>/assets/job.mjs" <action> <job> [argument]` from the original repository root or any checkout of that repository. Use Git and Node 20.11 or later. Give each job and task a unique lowercase ID of 1–63 letters, digits or hyphens, starting with a letter or digit. Read stdout as JSON and check the exit code. Diagnostics and project command output go to stderr. On errors inspect `status` and Git before retrying.

Supply JSON to commands that take input on stdin, using a quoted heredoc or equivalent. Keep secrets out of the input. The private state lives in the repository's common Git directory. Reopen it from the same local repository, even when switching clients.

## Discovery and preparation

- `list` takes no job ID. It returns IDs, paths, branches and statuses. `status <job>` reconciles the recorded state with Git and returns the job. A pending question lives on the held task.
- `start <job> [base]` creates a sibling worktree at the given revision or HEAD. Use the returned absolute `path` and branch throughout. Never substitute the original checkout after a setup failure.
- `baseline <job>` runs the project's harness.json checks. When absent, send a private equivalent derived from the accepted project workflow, for example `{"gate":[{"name":"tests","run":"npm test"}]}`. Inspect commands before using them. A failed baseline remains visible in status. Resolve environment failures and repeat before planning when possible.

## Planning and decisions

`plan <job>` takes the original request, a string with one distinct observable criterion per line and an array of tasks. Each file path is relative to the worktree root. Use one task for a small change.

```json
{
  "request": "Reject orders without lines.",
  "spec": "Submitting an empty order returns 400.\nA valid order still returns 201.",
  "tasks": [
    {
      "id": "validation",
      "brief": "Exercise POST /orders with zero lines and with one valid line. Expect 400 and 201 respectively. Preserve the existing error format. Run npm test -- orders.",
      "files": ["src/orders.ts", "test/orders.test.ts"],
      "after": [],
      "resources": ["orders-test-database"]
    }
  ]
}
```

- `revise <job> <task>` takes `{"brief":"updated complete task","files":["src/orders.ts","test/orders.test.ts"]}` for a pending or running task. Omit files to retain them. It preserves prerequisites, checkout, decisions and correction budget.
- `hold <job> <task>` takes `{"question":"..."}` while pending or running. Stop that worker first. Do this before waiting for a user decision, including one discovered while planning.
- `answer <job> <task>` takes `{"answer":"verbatim user reply","brief":"updated complete task","spec":"updated complete criteria"}`. Omit spec if unchanged. For multiple affected tasks update each hold. A task may return to pending if another worker occupies its slot or resource.

## Work

- `dispatch <job> [serial]` reserves up to two eligible tasks, or one in serial mode. Compare the returned running tasks with already active workers. Use each new task's absolute `file` for its brief and `path` for its checkout. Prepare that checkout before starting its worker. Pending tasks may depend on integration, resources or answers.
- `close <job> <task>` checks the task against the allowed paths, baseline commands and any additional project checks. It commits in the assigned worktree. A task in the job worktree becomes integrated directly. A parallel task becomes checked.
- `integrate <job> <task>` applies a checked patch to the latest job revision, checks the combined result and commits it. If the task moves to running after a failure, resolve it there and use `close`. The original patch remains available from `source.base` to `checked`.
- After failure, inspect the output, `failures`, `remaining` and task state. Three failed closes or failed reviews in total exhaust this job. Preserve the branch and diagnostics at exhaustion.
- `cleanup <job>` removes only eligible temporary worktrees. Run from the job or original checkout once workers have stopped. It retains the job branch and task refs. Inspect any retained path before further cleanup.

## Verification

- `review <job>` reruns the full gate and emits the independent review packet. Supply it to a new verifier. If independent review is impossible, record the missing evidence with `cannot verify`.
- `verdict <job>` takes the object described in [verifier.md](verifier.md). Only `verified` permits a success report. When a missing check becomes available, repeat `review`.
- `correct <job>` appends new tasks after all earlier tasks integrated. Use the plan input with new task IDs, omitting request and optionally spec. Supply the entire corrected spec if it changed. Dispatch, integrate and review the new candidate again.
