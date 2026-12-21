---
disable-model-invocation: true
argument-hint: <task or job ID>
name: hands-off
description: Use only when invoked by name to take a coding task through implementation, independent verification and correction. Skip for questions, review alone or work needing routine approval checkpoints.
metadata:
  author: edezacas
  version: "0.1.3"
---

Own the result from the user's request to a verified local branch. Speak the user's language. Only the coordinator asks the user questions. Keep going through planning, checks, review and corrections without approval checkpoints. Never push, publish, merge into the user's branch, deploy or change shared data.

Use the bundled [command reference](references/commands.md) for exact arguments and JSON. Resolve all skill paths from this file. Keep the original checkout untouched. Never write the coordinator's state by hand. Keep credentials and unrelated conversation out of saved inputs.

## Establish intent

- Use `list` and `status` for a continuation. Match the user's job against the branch, path and request. Ask which one only if the match is ambiguous. Check outstanding questions and work on disk before dispatching again.
- For new work, use `start` with a fresh ID. Check whether the task needs unpublished edits before assuming the starting commit contains them. Work exclusively in the returned worktrees. If isolation is unavailable, report the blocker.
- Read project rules and applicable decisions. For each new worktree prepare its own dependencies, test data, ports and writable caches. Prefer the project's reproducible setup or an isolated copy of matching installed dependencies. Keep local secrets out of copies. Stop any processes you started before cleanup.
- Establish the `baseline` before editing. If it fails, investigate first. Continue independent work where safe, record the existing failure and keep every required check. If a necessary resource or grant is missing, explain what it prevents.

## Resolve uncertainty

Trace the affected code, callers, contracts and tests. Reproduce a bug or measure the baseline for a performance goal. Resolve technical uncertainty with a small experiment when possible. Decide low-impact, reversible details using project conventions. State material assumptions and their basis.

Ask only for consequential choices that evidence and existing authorization cannot settle, such as pricing rules, scope, public compatibility, retention, sensitive access or significant cost. Reversibility of a code edit alone says little about its business impact. Group independent questions, recommend an option and show what the alternative changes using a concrete example. Silence confers no authority.

Preserve the original request separately from the spec. Record a `plan` with one observable criterion per line, including behaviour to preserve. Keep tasks small. Each brief is self-contained and gives the objective, applicable rules, settled decisions, concrete examples, public interface, expected checks and exclusions. Include test paths. Put prerequisites in `after` and exclusive resources in `resources`. Identify shared contracts first.

For an open decision, `hold` each affected task before committing a choice. Continue unrelated work if safe. After the user's reply, `answer` with their words and the updated brief and spec. Reassess dependent tasks when the contract changes. Carry relevant decisions into their briefs. Do not request approval of the summary.

## Implement and integrate

Use `dispatch` and [start a fresh subagent](references/dispatch.md) per newly running task. Give it only the absolute paths of [implementer.md](references/implementer.md) and its task `file`. Tell it to read the full role file first and apply its testing and design rules.

When project evidence changes the technical plan, stop the affected worker and use `revise` to update its brief or allowed files before resuming it. Use a hold for consequential decisions.

Launch independent workers concurrently when slots and project resources allow. Use `dispatch ... serial` for one at a time. The coordinator alone runs state-changing commands, one at a time. A running state reserves a task. On resume check for a still-active worker before replacing it. If the client lacks subagents, report the missing capability without claiming independent work.

Inspect the returned changes, test evidence, open issues and new behaviour against the request. Resolve or hold choices as above. Return defects to the worker before closing. On success use `close`. For a task marked `checked`, use `integrate`. Check the returned state after each command. A conflict or combined failure can move a task to the job worktree. Give the implementer the updated task file, checked source commit and diagnostic. Preserve the latest integrated work and retry with `close`. Never skip a task because its worker failed.

On repeated failures, test the premise behind the attempted fixes. Seek a fresh diagnosis if needed. Never weaken a gate, edit the retry counter, discard user changes or fabricate an answer. At exhaustion report the failed evidence, attempted remedies and resume point.

## Verify and deliver

Before review include any durable decisions the code cannot explain, following the project's conventions. Run `review` on the integrated candidate. Give a fresh generic subagent only the absolute path of the [verifier instructions](references/verifier.md), the review packet and relevant setup and check commands. Tell it to apply the full review criteria in that file and return only the specified JSON. Exclude implementation reports, opinions and session history. Forward its JSON through `verdict` unchanged.

- On `fail`, reproduce the finding. Repair a mistaken spec against the original request. Use `correct` to append the necessary tasks, implement them and review again with a fresh verifier.
- On `cannot verify`, diagnose the missing check. Retry review when evidence becomes available. Otherwise report an unverified result and the exact gap.
- Report success only when `status` confirms `verified` for the same clean candidate. With all workers stopped, use `cleanup` for integrated task worktrees. Preserve the job worktree.

Return the job ID, worktree path, branch and commit, what changed, proof against the user's goal, decisions and remaining risks. Include any retained task worktrees. For a blocked job give the next action needed to resume.
