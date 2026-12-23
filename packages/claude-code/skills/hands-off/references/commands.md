# Job commands

```sh
node "<skill-dir>/assets/job.mjs" <action> <job> [argument]
```

- **Where.** Any checkout of the repository, with Git and Node 20.11 or later. Any client can reopen the job from the same local repository.
- **IDs.** Unique for each job and task, 1–63 lowercase letters, digits or hyphens, not starting with a hyphen.
- **Input.** JSON on stdin through a quoted heredoc. Unknown keys are rejected. Keep secrets out.
- **Output.** JSON on stdout. `status` returns the whole job. Commands that change it return only its position, budget and tasks, with the `file` of the running one.
- **Errors.** Check the exit code. Stderr has the diagnostic and the path of the full log. Inspect `status` and Git before retrying.

## Prepare

**`list`** returns every job and its tasks `held` by a question.

**`status <job>`** reconciles the job with Git and returns it. Someone else's commits on its branch:

- With no task started they join the job. `adopted` lists them and it needs another review, or another baseline before planning.
- With a task started, or the recorded commit gone, every command fails and prints how to return to that commit without losing the changes. That rewrites the branch, so ask the user first unless you know that one of your workers made the commit.

**`start <job> [base]`** creates a sibling worktree at the given revision or HEAD. Use the returned `path` and branch throughout. From another job's worktree it begins at the project that job came from. Repeat it if interrupted. Never substitute the original checkout.

**`baseline <job> [setup]`** runs the setup command and the checks of `harness.json`. `plan` needs it to pass.

- **Setup.** One quoted argument, such as `"npm ci"`, or nothing to keep the last one. Keep secrets out of it. It installs dependencies from scratch using only what the repository declares, plus any local configuration the checks need. The final review repeats it on a fresh copy, so it must work twice in the same folder.
- **No `harness.json`.** Send a private gate derived from the project workflow, such as `{"gate":[{"name":"tests","run":"npm test"}]}`, or nothing to repeat the last one. Inspect commands before using them.
- **Failure.** Investigate first. Repair the environment or a wrong private gate. If the starting commit is broken, stop and tell the user which check fails and why. A repaired commit needs a job with a new ID. If a resource or grant is missing, explain what it prevents.

**`abandon <job>`** removes the worktree with its ignored files, the review copy and the private state, even if the folder is already gone. Use it only when the user asks, after stopping the workers.

- It refuses while there are uncommitted changes. Ask the user and never discard them yourself.
- The branch stays if its commits are nowhere else. `kept` names it, so tell the user.

## Plan

**`plan <job>`**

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

- **`request`.** The user's words verbatim, leaving out only secrets. Include every message about the job, such as a reply given before the plan.
- **`spec`.** One observable criterion per line, including behaviour to preserve. No headings. The verifier has to quote the words of the user or of a committed file that settle each line.
- **`decisions`.** Every consequential choice already settled. The `source` is `user` or a committed project file, and `quote` has the exact words of the `request` or of that file. If no words settle it, ask.
- **`tasks`.** One for a small change. `files` are relative to the worktree root and `after` lists prerequisites.

**`revise <job> <task>`** takes `{"brief":"complete task","files":["src/orders.ts"]}` for a pending or running task. Omit files to keep them.

**`hold <job> <task>`** takes `{"question":"..."}` for a pending or running task. Stop its worker first.

**`answer <job> <task>`** takes `{"answer":"verbatim reply","brief":"complete task","spec":"complete criteria","files":["src/orders.ts","docs/orders.md"]}` for each held task. Omit spec or files if unchanged.

- It saves the reply as a decision. Add to `files` the document that has to record it.
- A task that had started is running again with its edits in place. Give its `file` to a worker without another `dispatch`.

## Work

**`dispatch <job>`** starts the first pending task whose prerequisites are integrated. Its worker works in the job's `path`. A started task blocks the next one until closed, even while held.

**`close <job> <task>`** checks the task against its files and the gate, then commits it. A task without changes integrates with no commit.

- **Git hooks** are skipped. Run before closing any check that only a hook has, and mention it in the report.
- **Listed files that Git ignores** are rejected. If the product needs one, track it through the ignore rules and list them in the task. If it is local only, `revise` the list and make the code work without it.

**After a failure** inspect the message, `failures`, `remaining` and task state. Three attempts exhaust the job, and then only `status`, `continue` and `abandon` work.

- **Costs an attempt.** A failed check, a change outside the task's files, a listed file missing from the commit or a failed review.
- **Costs nothing.** A missing command, a failed setup, staged conflicts or files that change during the checks. Repair and repeat.

**`continue <job>`** takes `{"request":"verbatim reply"}` when the job is exhausted and the user agrees to go on. It saves the reply with the requests and gives three more attempts. The tasks, their edits, the spec and the decisions stay as they were. If the reply changes a task or the spec, use `revise` or `correct` next.

## Verify

**`review <job> [setup]`** runs the setup command and the gate in a fresh copy of the commit and prints the path of the `packet`. Give the verifier that path, not the content.

- **Failed setup.** Repair it or pass a replacement command.
- **Gate fails only in the copy.** Look for a file that Git ignores or an undeclared dependency. If the cause is outside the code, repair it and repeat.
- **After a failing verdict.** Use `correct` first.

**`verdict <job>`** takes no input. It reads the file written by the verifier, then removes it and the copy. Read the evidence in the returned `review`.

- It rejects a changed copy, or a pass without the words that settle each criterion. The verifier has already tried the same rules with `check <job>`, the command in its packet. If `verdict` still rejects the file, start again with `review`.
- If independent review is impossible, `verdict <job> coordinator` takes the object of [verifier.md](verifier.md) on stdin with the missing evidence. It only accepts `cannot verify`.
- Three `cannot verify` on the same candidate block another review until `correct`.

**`correct <job>`** changes a finished plan. Dispatch and close any new tasks, then review again. Send any of:

- `tasks` with new IDs
- the entire corrected `spec`
- new `decisions`, except those that `answer` saved
- `request`, along with one of the above, with the user's words when they asked for something more or settled a new decision

If the user settled a rule and the project documents such rules, a task has to add it there, even when the code is already right. Name the document in its brief and `files`.
