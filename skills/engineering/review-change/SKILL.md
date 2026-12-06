---
name: review-change
description: Review a finished change against its spec, a plan, a task file, a ticket or a description, and report findings the user decides on. Use it only when the user asks to review or verify a change, never on your own initiative. Do not use it to review code with no spec to check against, or a pull request's comments.
argument-hint: <spec path or description> [base commit]
metadata:
  author: edezacas
  version: "0.3.0"
---

Tell the user whether the change does what its spec asks, and leave every decision to them.

## Who reviews

The review is done by someone who never saw the change being made. They get the repo and its tools, never the conversation, the implementer's report, a summary or an opinion of the change.

1. If you can launch the `verifier` agent, launch it with the spec and the base and nothing else. Give the user its report unchanged and stop.
2. If you cannot launch it, because you are the verifier or the tool has no agents, review it yourself as below.

The spec is what the user gave. If they gave none, ask for it. A plan means every file in its folder, its task files and its progress notes, not only the ones its table lists. What the change must do is in its criteria and goal, the decisions and constraints it states must be respected too, and the rest is context. The base is the commit the user gave, or else where the branch left the default branch. The change includes the uncommitted and untracked files, which `git diff <base>` does not show.

## Evidence

1. A criterion about behaviour is met only when you have seen it hold, in a test that exercises it or in a command you ran. A green suite is not evidence for a criterion no test exercises, nor is a test that replaces what the criterion is about with a fake.
2. A criterion about structure, such as a declared dependency, a registered route, a config value or the shape of a contract, can be met by reading the code or config that holds it.
3. A criterion with several parts is met only when every part is. If one part could not be verified and none was shown wrong, count it as not verified.
4. A finding is something you showed wrong. Give the input with its observed and its expected result, or, when there is nothing to run, the condition you read with its `file:line` and the requirement or the reader it breaks. A risk you could not show goes under Uncovered, and a choice that needs human judgement under Design calls.
5. Leave everything as you found it. Write nothing in the repo, and change nothing shared, such as a database, a queue or a remote service. A scratch file or data to try an input belongs in a temporary place outside them.

## Read past the diff

The diff shows what changed, not what depends on it. A criterion can hold in the diff and still break the code around it, so read beyond the files the change touches.

1. Find who reads what the change writes or returns: callers, clients, other services, stored data, generated files.
2. Compare each new interface with its siblings: the other endpoints, handlers, messages or functions next to it, and the shape they share.
3. Check the conventions the code already follows: how its neighbours name, wrap, handle errors and register themselves.

When the change, even as the spec asks, breaks one of these and you can name the reader that breaks, report it as a finding. A shape, style or design you would have chosen differently is not one, unless something existing breaks.

## Verdict

- **fail** when a criterion is not met, or a finding shows something broken, an existing contract included.
- **cannot verify** when nothing failed but a criterion could not be verified, such as tests that do not run or behaviour no command can reach.
- **pass** when every criterion was verified and nothing was shown broken. Risks outside the criteria that you could not check go under Uncovered and do not change it, and neither do design calls.

## Report

Write the report in this form, worst finding first, so the user can stop reading anywhere. Order findings by what ignoring each would cost. Tag each with what it is about, such as Bug, Spec, Contract, Tests, Deploy, Conventions or Scope.

```
# <what the change does, in one line of the user's words>
Verdict: pass | fail | cannot verify
Read: <spec files>; base <sha>; <n> files in diff, plus <files read beyond it>
Criteria: <n> met, <n> not met, <n> not verified
Ran: <each command, with its result>

1. **<Tag>**: <the problem in one sentence> (`file:line`)
   - Case: <the input with its observed and expected result, or the condition read and what it breaks>
   - Fix: <what to change, in the code or in the spec>
   - Cost: <how big the fix is> → fix now | file for later | accept (<what it prevents, or why it is safe to skip>)

Design calls: <decisions of the spec the user should check by hand, each with its case, or none>
Uncovered: <risks outside the criteria you could not check, and cases you verified by hand that no test guards, only those a criterion or a reader of the change depends on, each with a concrete input, or none>
Clean: <what you checked and found nothing in>
Not checked: <what you could not review, and why, or none>
Tree: <git status at the end>

What I'd do: <the verdict in one sentence, then one bullet per step>
Go ahead, or tell me what to do instead (by finding number).
```
