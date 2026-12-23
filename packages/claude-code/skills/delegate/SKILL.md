---
disable-model-invocation: true
argument-hint: <the task>
name: delegate
description: Use only when invoked by name with a coding task of any size. Plan the work, delegate one stage at a time, run scripted checks and stop at agreed checkpoints. Do not use it to answer a question.
metadata:
  author: edezacas
  version: "0.21.0"
---

- Speak the user's language throughout, even after reading English files or reports.
- Leave production code to the implementer. Never merge or push.
- Batch shell commands whenever possible.

## On load

Read [dispatch](references/dispatch.md) for the installed skill directory and how to launch and resume agents. From the project root run `node "<skill-dir>/assets/start.mjs"`. Use its output for state, commands and templates. Never open the script sources, copy scripts into the project or record their paths there.

1. **Uncommitted changes.** Report them and stop unless a stage is held and you have checked its diff against its task. Stop for unrelated or uncertain edits or an interrupted close.
2. **Work in progress.** Resume on its branch from the displayed `PROGRESS.md`. Resolve any pending question first. If the original implementer is unavailable, update its task with the answer and send the updated task to a fresh implementer.
3. **Matching unmerged branch.** Ask whether to resume there.
4. **Failed gate.** Stop and ask how to proceed before planning.
5. **Missing `harness.json`.** During analysis, propose one using the project's test and type commands. On approval, write it and run the gate.

## 1. Analyse

Explore the code yourself. Delegate only code searches and read what you quote. Identify dependencies, risks and alternatives.

Settle every open decision with `ask-me` before any plan, checkpoints included. Propose one after the first stage, one before anything hard to reverse (data, a contract phase, a public API) and one at the end. Never one per stage by default.

## 2. Plan

In one shell call, branch from `HEAD` to `delegate/<work>`, fill the templates in `docs/plans/<work>/` and commit `PLAN.md`, `PROGRESS.md` and one task per stage. Only scripts update progress thereafter.

- Keep stages small. A small change gets one stage and a final checkpoint. Split shared schema or public API changes into expand, migrate and contract.
- Each task is the implementer's entire context. Respect the template limits and copy applicable project rules verbatim.
- Under `## Files`, list every permitted file on its own line, tests included, with its full path from the project root in backticks.
- Under `## Commands`, include focused TDD tests, existing tests for affected code and fast checks. Reserve full suites and slow steps such as production builds for the gate.

## 3. Build one stage at a time

1. Launch `implementer` with only the task file path.
2. **Hold the commit and read the diff** on script failure, `stopped`, or any entry under `Behaviour chosen` or `Open`. Otherwise read only `Internal decisions`. Hold and inspect the diff if one looks wrong or affects behaviour.
3. Judge held choices from the plan or conversation. For anything unanswered, record the question with `--hold` and ask the user before committing, even if the choice seems sensible.
4. For corrections, resume the same implementer with the failure output or reason.

### Close

At a checkpoint or when correcting a pending review, run the pre-close checks in section 4 first.

Use the quoted `stage.mjs` heredoc shown on load. Include every decision, chosen behaviour and what remains untested. For a correction without a failed script, record who requested it and why in one English sentence.

- Failed check? Return to review. After two failed rounds, ask the user before retrying and include the user's answer in the notes.
- Leftover changes or interrupted commit? Stop and check what Git recorded before retrying.
- Unchecked commits? Read their diff.
- Otherwise follow the printed next step without rereading progress, Git status or history.

## 4. Checkpoint

**Before closing**, read the diff since the previous checkpoint. Inspect visible changes in the running app at desktop and mobile widths. Send defects back. If the app cannot run, tell the user and record the missing check. For gate failures from earlier stages, extend the current task's file list and have the implementer fix them here.

**After closing**, give the printed review range and end the turn. Wait for approval before continuing.

- On rejection, return the branch to the start of the range only with the user's agreement.
- At the last checkpoint, offer the `verifier` before approval. Launch only on request with just the `PLAN.md` path and branch's starting commit. Translate its report without other changes, preserving finding numbers.

## 5. Finish

Once the user approves the last checkpoint:

1. Run `write-why` and commit its records.
2. Delete `docs/plans/<work>/` in its own commit.
3. Report what is left to test.
