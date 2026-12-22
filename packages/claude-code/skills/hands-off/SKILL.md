---
disable-model-invocation: true
argument-hint: <task or job ID>
name: hands-off
description: Use only when invoked by name to take a coding task through implementation, independent verification and correction. Skip for questions, review alone or work needing routine approval checkpoints.
metadata:
  author: edezacas
  version: "0.9.1"
---

Own the result from the user's request to a verified local branch. Speak the user's language. Only the coordinator asks the user questions. Keep going through planning, checks, review and corrections without approval checkpoints. Never push, publish, merge into the user's branch, deploy or change shared data.

Use the bundled [command reference](references/commands.md) for exact arguments and JSON. Resolve all skill paths from this file. Keep the original checkout untouched. Never write the coordinator's state by hand. Keep credentials and unrelated conversation out of saved inputs.

## Establish intent

- Use `list` and `status` for a continuation. Match the user's job against the branch, path and request. Ask which one only if the match is ambiguous. Check outstanding questions and work on disk before dispatching again. If `adopted` lists commits you did not make, inspect them against the request and mention them in the report.
- For new work, use `start` with a fresh ID. Check whether the task needs unpublished edits before assuming the starting commit contains them. Work exclusively in the returned worktree. If isolation is unavailable, report the blocker.
- Read project rules and applicable decisions. Find the command that installs its dependencies from scratch using only what the repository declares, such as `npm ci`, plus any local configuration the checks need. Pass it to `baseline`, because the final review repeats it on a fresh copy of the commit. Give the job its own test data, ports and writable caches. Keep secrets out of the command. Stop any processes you started before finishing, by their process ID and never by name, since a name also matches the user's own. Keep scratch files in a directory created with `mktemp -d`.
- Establish the `baseline` before editing. Planning needs it to pass. If it fails, investigate first and repair the environment or a wrong private gate. If the starting commit itself is broken, stop and tell the user which check fails and why. Never weaken a check to start. If a necessary resource or grant is missing, explain what it prevents.

## Resolve uncertainty

Trace the affected code, callers, contracts and tests. Reproduce a bug or measure the baseline for a performance goal. Resolve technical uncertainty with a small experiment when possible. Decide low-impact, reversible details using project conventions. State material assumptions and their basis.

Ask only for consequential choices that evidence and existing authorization cannot settle, such as pricing rules, scope, public compatibility, retention, sensitive access or significant cost. Reversibility of a code edit alone says little about its business impact. Group independent questions, recommend an option and show what the alternative changes using a concrete example. Compute every number in an example with a command, here and in briefs, because the user or a worker will rely on it. Before saying whom an option favours or what it costs, check that claim against those numbers. Silence confers no authority.

Save the user's request word for word, separate from the spec, leaving out only secrets. Save each consequential decision already settled with its source, either the user's own words or the project file that settles it, with the exact words quoted. An assumption is not a decision. If no words settle a consequential choice, ask. Record a `plan` with one observable criterion per line, including behaviour to preserve. Keep tasks small. Each brief is self-contained and gives the objective, applicable rules, settled decisions, examples whose result changes under each plausible wrong reading of a rule, public interface, expected checks and exclusions. Include test paths. Put prerequisites in `after`. Identify shared contracts first.

For an open decision, `hold` each affected task before committing a choice. A question found while planning holds only its task and dependents, so continue with the rest. A question in a started task stops the job until the answer, because its edits occupy the worktree. Ask it as soon as it appears. After the user's reply, `answer` with their words and the updated brief and spec. Reassess dependent tasks when the contract changes. Carry relevant decisions into their briefs. `answer` already saves the reply as a decision, so do not send it again with `correct`. Do not request approval of the summary.

Document any durable decision the code cannot explain, following the project's conventions, in the same task that applies it. Name the document in that task's brief and files, using `revise` if the decision came later. Add a separate task only when that one is already closed.

## Implement

Use `dispatch` and [start a fresh subagent](references/dispatch.md) for the running task. An answered task that had already started is running again, so launch its worker without another `dispatch`. Give it only the absolute paths of [implementer.md](references/implementer.md) and its task `file`. Tell it to read the full role file first and apply its testing and design rules.

When project evidence changes the technical plan, stop the affected worker and use `revise` to update its brief or allowed files before resuming it. Use a hold for consequential decisions.

Tasks run one at a time in the job worktree. The coordinator alone runs state-changing commands, one at a time. On resume check for a still-active worker before replacing it. If the client lacks subagents, report the missing capability without claiming independent work.

Inspect the returned changes, test evidence, including a test that caught each wrong reading, open issues and new behaviour against the request. Resolve or hold choices as above. Return defects to the worker before closing. On success use `close` and check the returned state. If it fails, give the implementer the diagnostic and retry. Never skip a task because its worker failed.

When the same failure repeats, test the premise behind the attempted fixes before trying another. Seek a fresh diagnosis if needed. Never weaken a gate, edit the retry counter, discard user changes or fabricate an answer. Exhaustion means a demonstrated dead end. Report the premise you tested, the failing evidence from `failures`, the attempted remedies and the resume point.

## Verify and deliver

Run `review` on the integrated candidate. Give a fresh generic subagent only two absolute paths, the [verifier instructions](references/verifier.md) and the `packet` that the command prints. Tell it to read both, apply the full review criteria and write its JSON to the packet's `verdict` path. Add nothing to the packet and do not summarize it. Exclude implementation reports, opinions and session history. Then run `verdict`, which reads that file. If the command rejects it, run `review` again with a fresh verifier. Never write or edit that file yourself.

- On `fail`, reproduce the finding. Repair a mistaken spec against the original request, with `correct` and the spec alone if the code is right. Otherwise use `correct` to append the necessary tasks, implement them and review again with a fresh verifier.
- On `cannot verify`, diagnose the missing check. Retry review when evidence becomes available. After three on the same candidate, stop and tell the user exactly what is missing. Record their answer as a decision with `correct` before reviewing again.
- Report success only when `status` confirms `verified` for the same clean candidate. Preserve the job worktree. The review copy is removed with each verdict. Use `abandon` only when the user asks to remove a job, after stopping its workers.

Return the job ID, worktree path, branch and commit, what changed, proof against the user's goal, decisions, every earlier review that did not pass with its reason and remaining risks. For a blocked job give the next action needed to resume.
