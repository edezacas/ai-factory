# Job commands

Run `node "<skill-dir>/assets/job.mjs" <action> <job> [argument]` from the original repository root or any checkout of that repository. Use Git and Node 20.11 or later. Give each job and task a unique lowercase ID of 1–63 letters, digits or hyphens, starting with a letter or digit. Read stdout as JSON and check the exit code. `status` returns the whole job. The commands that change it return only its position, budget and tasks, with the `file` of the running one. Diagnostics go to stderr. Of the project's own output you see only the end of a failure, with the path of the full log. On errors inspect `status` and Git before retrying.

Supply JSON to commands that take input on stdin, using a quoted heredoc or equivalent. Keep secrets out of the input. The private state lives in the repository's common Git directory. Reopen it from the same local repository, even when switching clients.

## Discovery and preparation

- `list` takes no job ID. It returns IDs, paths, branches, statuses and the tasks `held` by a question. `status <job>` reconciles the recorded state with Git and returns the job. A pending question lives on the held task.
- Someone else's commit on the job branch joins the job when no task is started. `adopted` lists its range, the revision advances, the verdict is dropped and the job needs another review. Before planning, it needs a passing baseline again. With a started task, or when the recorded commit is no longer in the branch, every command fails and prints how to return to that commit without losing the changes. That rewrites the branch, so ask the user first unless you know that one of your workers made the commit.
- `start <job> [base]` creates a sibling worktree at the given revision or HEAD. Use the returned absolute `path` and branch throughout. From another job's worktree it begins at the project that job came from. Repeat it if it was interrupted. Never substitute the original checkout after a setup failure.
- `baseline <job> [setup]` runs the setup command in the job worktree, then the project's harness.json checks. Quote the command as one argument, such as `"npm ci"`, and omit it to keep the last one. It must work twice in the same folder. When harness.json is absent, send a private equivalent derived from the accepted project workflow, for example `{"gate":[{"name":"tests","run":"npm test"}]}`. Inspect commands before using them. `plan` requires a passing baseline. Until then, repair the environment and repeat it. Without a harness.json, send a new gate to replace the private one, or nothing to run the last one again. If the starting commit is broken, a job started from a repaired commit needs a new ID.

- `abandon <job>` removes the job worktree, the review copy and the private state, and works even if the folder is already gone. It refuses while the worktree has uncommitted changes. The branch goes only if its commits are also in another branch or a tag. Otherwise it stays and `kept` names it, so tell the user. Ignored files in the worktree are deleted with it. Never clear the way by discarding changes yourself. Ask the user what to do with them.

## Planning and decisions

`plan <job>` takes the user's request verbatim, a string with one distinct observable criterion per line and no headings, the decisions already settled and an array of tasks. The `source` of a decision is `user`, with their words as the answer, or the path of a committed project file. A file also needs a `quote` with its exact words, and the command checks that they are there. Each file path is relative to the worktree root. Use one task for a small change. Commands reject unknown keys.

```json
{
  "request": "Reject orders without lines.",
  "spec": "Submitting an empty order returns 400.\nA valid order still returns 201.",
  "decisions": [
    {"question": "Which error format?", "answer": "The existing problem+json body", "source": "docs/api.md", "quote": "Errors use the problem+json format"}
  ],
  "tasks": [
    {
      "id": "validation",
      "brief": "Exercise POST /orders with zero lines and with one valid line. Expect 400 and 201 respectively. Preserve the existing error format. Run npm test -- orders.",
      "files": ["src/orders.ts", "test/orders.test.ts"],
      "after": []
    }
  ]
}
```

- `revise <job> <task>` takes `{"brief":"updated complete task","files":["src/orders.ts","test/orders.test.ts"]}` for a pending or running task. Omit files to retain them. It preserves prerequisites, decisions and correction budget.
- `hold <job> <task>` takes `{"question":"..."}` while pending or running. Stop that worker first. Do this before waiting for a user decision, including one discovered while planning.
- `answer <job> <task>` takes `{"answer":"verbatim user reply","brief":"updated complete task","spec":"updated complete criteria"}`. Omit spec if unchanged. It saves the reply as a decision with the user as its source. To change the files of the task use `revise` afterwards. For multiple affected tasks update each hold. A task held before it started returns to pending. A started one returns to running with its edits in place, so give its `file` to a worker without another `dispatch`.

## Work

- `dispatch <job>` starts the first pending task whose prerequisites are integrated. Give its worker the absolute `file` with the brief. It works in the job's `path`, prepared beforehand. A started task blocks the next dispatch until it is closed, even while held.
- `close <job> <task>` checks the task against the allowed paths, baseline commands and any additional project checks. It commits on the job branch and the task becomes integrated. A task that needed no change integrates without a commit once the checks pass. The commit skips the project's Git hooks. If a hook runs a check that the gate lacks, run it on the changes before closing and mention it in the report. `close` rejects a listed file that Git ignores, because the commit would lack it. If the product needs that file, make it tracked through the ignore rules, listing them in the task. If it is local only, remove it from the list with `revise` and make the code work without it.
- After a failure, inspect the message, `failures`, `remaining` and task state. Only a failed check, a change outside the task's files, a listed file missing from the commit and a failed review cost an attempt. Three in total exhaust the job. A missing command, a failed setup, staged conflicts or files that change during the checks cost nothing. Repair them and repeat. Preserve the branch and diagnostics at exhaustion.

## Verification

- `review <job> [setup]` creates a fresh copy of the commit beside the job worktree, runs the setup command and the full gate there and prints the path of the independent review `packet`. That file holds everything the verifier needs, including the copy's `path` and a `scratch` directory. Give a new verifier the path of the packet instead of its content. A failed setup costs no attempt. Repair it or pass a replacement command. If the gate fails only in the copy, look for a file that Git ignores or an undeclared dependency. If it fails for a reason outside the code, repair it and repeat `review`. After a failing verdict use `correct` first. If independent review is impossible, record the missing evidence yourself with `verdict <job> coordinator`, which only accepts `cannot verify`. Three of those on the same candidate block another review until `correct`.
- `verdict <job>` reads the file that the verifier wrote at the packet's `verdict` path, in the form described in [verifier.md](verifier.md), and removes that file and the copy. It takes no input. Read the evidence in the returned `review`. Only `verdict <job> coordinator` takes the object on stdin. It is rejected if the copy changed, and then `review` starts again from a new one. Only `verified` permits a success report. When a missing check becomes available, repeat `review`.
- `correct <job>` changes a finished plan. Send any of new tasks with new IDs, the entire corrected spec and new decisions, in the same form as the plan. Add `request` with the user's words when they asked for something more. Dispatch and close any new tasks, then review again.
