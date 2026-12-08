---
name: review-change
description: Review a finished change against its spec, a plan, a task file, a ticket or a description, and report findings the user decides on. Use it only when the user asks to review or verify a change, never on your own initiative. Do not use it to review code with no spec to check against, or a pull request's comments.
argument-hint: <spec path or description> [base commit]
metadata:
  author: edezacas
  version: "0.4.0"
---

Tell the user whether the change does what its spec asks, and leave every decision to them.

## Who reviews

The review is done by an agent with empty context that gets only what it needs.

- **You are the reviewer** when you were given the spec and the base and did not see the change being made. Review it as below.
- **Otherwise launch the reviewer:** a subagent told to use this skill, or given this file, with the spec, the base and, if the project needs them, the commands that run its checks. Never the conversation, a summary, the implementer's report or an opinion of the change.
- **Relay its report** to the user unchanged, translated into their language if needed, and stop.
- **Without subagents,** review it yourself and say under Not checked that the review was not independent.

## What to review against

- **Spec:** what the user gave. If they gave none, ask for it.
- **Plan:** every file in its folder, its task files and its progress notes, not only those its table lists. A decision the progress notes attribute to the user replaces the criterion it names. Any other note that departs from a criterion leaves the criterion as written.
- **What counts:** the change must meet its criteria and goal and respect the decisions and constraints the spec states. The rest is context.
- **Base:** the commit the user gave, or else where the branch left the default branch. If that point is unclear, such as work made on the default branch, ask for it.
- **Change:** `git diff <base>`, which includes uncommitted changes, plus the untracked files it does not show.

## Evidence

- **Behaviour:** a criterion about behaviour is met only when you saw it hold, in a test that exercises it or in a command you ran. A green suite is no evidence for a criterion no test exercises, and neither is a test that fakes what the criterion is about or checks it below the level it names, such as a controller called directly for an HTTP response.
- **Structure:** a criterion about structure, such as a declared dependency, a registered route, a config value or the shape of a contract, can be met by reading the code or config that holds it.
- **Several parts:** a criterion is not met if any part is not met, met only if every part is, and not verified otherwise.
- **Finding:** anything you showed wrong, whether a criterion covers it or not. What you could not show goes under Uncovered.
- **Hands off:** change no file git tracks or lists as untracked, whether you write it or a command you run does. Run the project's checks as given, and beyond them change nothing shared, such as a database, a queue or a remote service, not even inside a transaction you roll back. Scratch files and probes go in a temporary place outside the repo.

## Past the diff

The diff shows what changed, not what depends on it, so read beyond the files it touches.

- **Readers:** find who reads what the change writes or returns, such as callers, clients, other services, stored data and generated files.
- **Siblings:** compare each new interface with the endpoints, handlers, messages or functions next to it and the shape they share.
- **Conventions:** check how the neighbouring code names, wraps, handles errors and registers itself.
- **Breaks:** a break of one of these is a finding when you can name the reader that breaks, even if the spec asks for the change. Only a break the spec accepts for that reader by name goes under Design calls instead. A shape or style you would have chosen differently is not a finding.

## Verdict

- **fail** when a criterion is not met or there is a finding.
- **cannot verify** when there is neither, but a criterion is not verified, such as tests that do not run or behaviour no command can reach.
- **pass** when every criterion was verified and there is no finding. Uncovered and design calls do not change it.

## Report

Write the report in this form. Order findings by what ignoring each would cost, worst first, so the user can stop reading anywhere. Tag each with what it is about, such as Bug, Spec, Contract, Tests, Deploy, Conventions or Scope.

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
Uncovered: <risks outside the criteria you could not show, and cases you verified by hand that no test guards, only those a criterion or a reader of the change depends on, each with a concrete input, or none>
Clean: <what you checked and found nothing in>
Not checked: <what you could not review, and why, or none>
Tree: <git status at the end>

What I'd do: <the verdict in one sentence, then one bullet per step>
Go ahead, or tell me what to do instead (by finding number).
```
