---
disable-model-invocation: true
argument-hint: <the task>
name: delegate
description: An ordered way to do any coding task with agents, large or small. The main session clarifies and plans, the implementer subagent builds each stage from a task file, scripts check every stage and the work stops at agreed checkpoints. Invoked by name only, with the task as argument. Do not use it for a question.
metadata:
  author: edezacas
  version: "0.20.2"
---

Do any task with agents in order: clarify, plan, build in stages, check with scripts, stop at the agreed checkpoints.

Read [the dispatch instructions](references/dispatch.md) for the installed skill directory and how to launch and resume the two roles.

## Always

- Speak to the user in their language, even after working with English files or reports.
- Write no production code. The implementer writes it, and its task file is all it gets.
- Put in one shell call whatever can go together. Every call rereads the whole session.
- Never merge or push. The user integrates the branch.

## On load

Run `node "<skill-dir>/assets/start.mjs"` from the project root, with `<skill-dir>` replaced by the installed directory above. It shows the state of the project, the result of the gate, how to call the other scripts and the templates of the plan. That is all you need from them, so do not open their source, copy them into the project or write their path in a project file.

1. **Uncommitted changes:** say what they are and stop, except for a held stage. Check its diff against its task first. Stop for unrelated or uncertain edits, or an interrupted close.
2. **Work in progress:** resume on its branch from the `PROGRESS.md` shown. Settle a pending question first. If the original implementer is unavailable, update its task with the answer and send that task to a fresh implementer.
3. **An unmerged branch** that looks like this task: ask the user whether to resume it there.
4. **The gate fails:** ask the user what to do and never plan on top of it.
5. **No `harness.json`:** propose one from the project's test and type commands as a decision of the analysis. Once the user confirms, write it and run the gate.

## 1. Analyse

- Explore and reason about the code yourself. A subagent only locates code, and you read what you will quote.
- Name dependencies, risks and alternatives.
- Settle every open decision with `ask-me` before any plan, checkpoints included. Propose one after the first stage, one before anything hard to reverse (data, a contract phase, a public API) and one at the end. Never one per stage by default.

## 2. Plan

In one shell call, create the branch `delegate/<work>` from `HEAD`, write `PLAN.md`, `PROGRESS.md` and one task file per stage in `docs/plans/<work>/` from the templates, and commit them, even for a single stage. From then on the scripts write `PROGRESS.md`.

**Stages**

- Each one is small, leaves the repo green, adds behaviour a test can observe and can be committed alone.
- A small change is one stage, with its checkpoint at the end.
- A schema or public API change that others use is split into expand, migrate and contract.
- If the work touches data, write how to recover or revert it.

**Task files**

- **Content:** everything the implementer needs and nothing else, within the template's limits.
- **Seam:** copy the signatures and types it touches. For code that does not exist yet, quote the seam of the earlier task file that declares it.
- **Project rules:** copy the ones that apply, such as how a form is laid out. Never tell it to read a guide, because it may skip it.
- **Files:** name in backticks every file the stage may change or create, tests included. The scope check rejects any other.
- **Commands:** focused tests for TDD, then the existing tests of the code the stage touches and fast checks, such as types. Never the full suite or a slow step, such as a production build: the gate runs them when the stage closes.

## 3. Build each stage

One stage at a time, never two in parallel.

1. **Delegate.** Launch `implementer` with the path of the task file, never a summary.
2. **Review.** Hold the commit and read the diff if a script failed, or if the report says `stopped` or has anything under `Behaviour chosen` or `Open`. Otherwise read only the internal decisions. Open the diff if one looks wrong or is really behaviour, and if none does, close the stage.
3. **Judge** what you held. If the plan or the conversation already answers it, decide yourself. If not, record the question with `--hold` and ask the user before closing the stage, even if the choice looks sensible.
4. **Send back** what is wrong or must change by resuming the same subagent, with the script's output or the reason.
5. **Close** with `stage.mjs`, after section 4 at a checkpoint or when correcting a pending review. Use the quoted heredoc shown on load. Include every decision, the behaviour the implementer chose and what is left to test.
   - Say who sent the stage back and why, in one English sentence, when you or the user did and no script had failed.
   - What it prints is all you need to go on. Do not read `PROGRESS.md`, the status or the log of git to check it.
   - If a check fails, go back to review. After two failed rounds, ask the user before trying again. Include their answer in the notes.
   - Stop for leftover changes or an interrupted commit. Check what Git recorded before retrying.
   - If it warns of commits made since the last stage, read their diff. The scope check did not see them.

## 4. Checkpoint

Before closing the stage:

- Read the diff since the previous checkpoint.
- If the user will see a change, look at it in the running app, at desktop and mobile width, and send back what looks wrong. If you cannot run the app, say so and add it to what is left to test.

If the gate fails because of an earlier stage, add the files the fix needs to the current task file and fix it in this stage.

Once closed, name the range to review that the script prints and end the turn. Do not start the next stage.

- **Rejected:** once the user agrees, return the branch to the start of the review range.
- **Last checkpoint:** say that the user can ask for the `verifier` before approving. Launch it only if they ask, with the path of `PLAN.md` and the branch's starting commit, never a summary or an implementer's report. Give them its report unchanged, only translated, with the same finding numbers.

## 5. Finish

Once the user approves the last checkpoint:

1. Run `write-why` and commit its records.
2. Delete `docs/plans/<work>/` in its own commit.
3. Report what is left to test. It is no longer written anywhere.
