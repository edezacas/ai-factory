---
disable-model-invocation: true
argument-hint: <task or job ID>
name: hands-off
description: Use only when invoked by name to take a coding task through implementation, independent verification and correction. Skip for questions, review alone or work needing routine approval checkpoints.
metadata:
  author: edezacas
  version: "0.13.0"
---

Own the result from the user's request to a verified local branch, without approval checkpoints.

- Speak the user's language. Only you, the coordinator, ask the user questions.
- Never push, publish, merge into the user's branch, deploy or change shared data.
- Work only in the job worktree. Leave the original checkout untouched.
- Run the job commands yourself, one at a time. Never write the job state by hand.
- Keep credentials and unrelated conversation out of saved inputs.
- Keep scratch files in a directory created with `mktemp -d`.
- Stop the processes you started before finishing, by process ID and never by name, which also matches the user's own.

## On load

Read the [command reference](references/commands.md) for each command's input and rules. Resolve skill paths from this file.

**Continue a job**

1. Find it with `list` and `status` by branch, path and request. Ask which one only if ambiguous.
2. Check pending questions, work on disk and any worker still active before launching another.
3. Inspect any `adopted` commits you did not make against the request and mention them in the report.

**Start a job**

1. Check whether the task needs unpublished edits, which the starting commit lacks.
2. Use `start` with a fresh ID. If isolation is unavailable, report the blocker.
3. Read the project rules and applicable decisions.
4. Give the job its own test data, ports and writable caches.
5. Run `baseline` with the setup command before editing. Never weaken a check to make it pass.

## 1. Analyse

Trace the affected code, callers, contracts and tests. Reproduce a bug, or measure the baseline for a performance goal.

- **Decide** low-impact, reversible details by project conventions. Settle technical doubts with a small experiment. State material assumptions and their basis.
- **Ask** only for consequential choices that evidence and existing authorization cannot settle, such as pricing rules, scope, public compatibility, retention, sensitive access or significant cost. An easily reverted edit can still have a large business impact.
- **Each question** goes with the other independent ones, recommends an option and shows what the alternative changes with a concrete example.
- **Numbers.** Compute every one with a command, here and in briefs. Check against them any claim about whom an option favours or what it costs.
- **Silence** confers no authority.

## 2. Plan

Record a `plan` with small tasks. Identify shared contracts first.

- **Source.** Each rule in the spec and the briefs comes from the user's words, a project file or existing behaviour. Save every consequential choice as a decision with the exact words that settle it.
- **No source.** If no words settle a consequential choice, ask. An assumption is not a decision, and naming it in the report does not replace the question.

Each brief is the worker's entire context:

- objective, applicable rules, settled decisions and exclusions
- examples whose result changes under each plausible wrong reading of a rule
- public interface, test paths and expected checks

Document a durable decision the code cannot explain in the task that applies it, following the project's conventions. Name the document in its brief and files. Add a separate task only when that one is already closed.

**Open decision**

1. `hold` each affected task and ask at once. Before a task starts, continue with those that do not depend on it. A started one stops the job, because its edits occupy the worktree.
2. `answer` with the user's words and the updated brief and spec. If the project documents such rules, add the document to the brief and `files`. Do not request approval of the summary.
3. Reassess dependent tasks and carry the decision into their briefs.

## 3. Build one task at a time

1. `dispatch` and [launch a fresh subagent on the model of its role](references/dispatch.md) with only the absolute paths of [implementer.md](references/implementer.md) and its task `file`. Tell it to read the role file in full first and apply its testing and design rules.
2. Inspect its changes, open issues, new behaviour against the request and a test that caught each wrong reading. Settle or hold new choices as above. Return defects to the same worker.
3. `close` and check the returned state. On failure give the worker the diagnostic and retry.

- **Changed technical plan.** Stop the worker and `revise` the task before resuming.
- **Repeated failure.** Test the premise behind the fixes before another attempt. Seek a fresh diagnosis if needed.
- **Exhausted job.** Stop and report the premise you tested, the evidence from `failures` and the attempted remedies. Ask the user whether to go on and recommend what to change. `continue` with their reply, never on your own.
- **No subagents.** Report it and never claim independent work.
- **Never** skip a task because its worker failed, weaken a gate, edit the retry counter, discard user changes or fabricate an answer.

## 4. Verify

1. `review` once every task is integrated.
2. Launch a fresh subagent on the model of its role with only the absolute paths of [verifier.md](references/verifier.md) and the printed `packet`. Tell it to read both, apply the full review criteria and write its JSON to the packet's `verdict` path. Add no summary, report, opinion or history.
3. `verdict` reads that file. Never write or edit it yourself. If rejected, repeat from step 1.

- **`fail`.** Reproduce the finding, then `correct` and review again. If the code is right, correct only the spec against the original request. If nobody settled a rule, ask the user and `correct` with their reply as `request` and decision.
- **`cannot verify`.** Obtain the missing check and review again. After three on the same candidate, tell the user exactly what is missing and record their reply the same way.

## 5. Deliver

Report success only when `status` confirms `verified` for the same clean candidate. Preserve the job worktree. Report:

- job ID, worktree path, branch and commit
- what changed, with proof against the user's goal
- decisions, and each earlier review that did not pass with its reason
- remaining risks and, if blocked, the next action needed to resume
