---
disable-model-invocation: true
argument-hint: <the task>
name: delegate
description: An ordered way to do any coding task with agents, large or small. The main session clarifies and plans, the implementer subagent builds each stage from a task file, scripts check every stage and the work stops at agreed checkpoints. Invoked by name only, with the task as argument. Do not use it for a question.
metadata:
  author: edezacas
  version: "0.19.0"
---

Do any task with agents in order: clarify, plan, build in stages, check with scripts, stop at the agreed checkpoints.

Read [the dispatch instructions](references/dispatch.md) for the installed skill directory and how to launch and resume the two roles.

## Always

- Speak to the user in their language, even after working with English files or reports.
- Write no production code. The implementer writes it, and its task file is all it gets.
- Put in one shell call whatever can go together. Every call rereads the whole session.
- Never merge or push. The user integrates the branch.

## Scripts

Run them from the project root. In the commands below, replace `<skill-dir>` with the installed directory above. Never copy them into the project or write their path in a project file.

- **Gate:** `node "<skill-dir>/assets/gate.mjs"` runs every step of `harness.json`.
- **Close a stage:** `node "<skill-dir>/assets/stage.mjs" [--affected] <task file> "<message>" [<main|user> "<reason>"]` runs the gate and the scope check, and commits only if both pass.
  - `--affected` skips the steps whose `paths` did not change. Use it always, except to close a stage with a checkpoint.
  - `<main|user> "<reason>"` logs who sent the stage back and why, in one English sentence. Use it when you or the user sent it back and no script had failed.

`harness.json`, at the project root:

```json
{ "gate": [
  { "name": "api-tests", "run": "cd api && npm test", "paths": ["api"] },
  { "name": "client-tests", "run": "cd client && npm test", "paths": ["client"] }
] }
```

Use `paths` only if the project has separate areas. A folder two areas use goes in the steps of both. A step that checks everything has none.

## On load

1. Dirty tree: say what is uncommitted and stop.
2. `docs/plans/<work>/PROGRESS.md` exists: resume from it, on its branch.
3. No `harness.json`: propose one from the project's test and type commands as a decision of the analysis. Write it once the user confirms.

## 1. Analyse

- Explore and reason about the code yourself. A subagent only locates code, and you read what you will quote.
- Name dependencies, risks and alternatives.
- Run the gate on the untouched tree and judge it by its exit code, not its output. If it fails, ask the user what to do and never plan on top of it.
- Settle every open decision with `ask-me` before any plan, checkpoints included. Propose one after the first stage, one before anything hard to reverse (data, a contract phase, a public API) and one at the end. Never one per stage by default.

## 2. Plan

In one shell call, create the branch `delegate/<work>` from `HEAD`, write these files in `docs/plans/<work>/` and commit them, even for a single stage:

- `PLAN.md`, from `assets/PLAN.md`.
- One task file per stage, from `assets/task.md`.
- `PROGRESS.md`, from `assets/PROGRESS.md`, with the branch and its starting commit.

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
3. **Judge** what you held. If the plan or the conversation already answers it, decide yourself. If not, ask the user before closing the stage, even if the choice looks sensible.
4. **Send back** what is wrong or must change by resuming the same subagent, with the script's output or the reason. After two failed rounds, stop and ask the user.
5. **Close.** If the stage has a checkpoint, follow section 4 first. In one call, update `PROGRESS.md` and run `stage.mjs`.
   - Record the stage and its base, the decisions and whether the user or the implementer took each, the behaviour the implementer chose and whether you or the user accepted it, what is left to test and the next step. Another session must be able to continue from this file alone.
   - If it fails, nothing is committed: go back to review.
   - If it warns of commits made since the last stage, read their diff. The scope check did not see them.

## 4. Checkpoint

Before closing the stage:

- Read the diff since the previous checkpoint.
- If the user will see a change, look at it in the running app, at desktop and mobile width, and send back what looks wrong. If you cannot run the app, say so and add it to what is left to test.
- Set `PROGRESS.md` to waiting for review.

If the full gate fails because of an earlier stage, add the files the fix needs to the current task file and fix it in this stage.

Once closed, name the range to review and end the turn. Do not start the next stage.

- **Rejected:** once the user agrees, return the branch to the start of the review range.
- **Last checkpoint:** say that the user can ask for the `verifier` before approving. Launch it only if they ask, with the path of `PLAN.md` and the branch's starting commit, never a summary or an implementer's report. Give them its report unchanged, only translated, with the same finding numbers.

## 5. Finish

Once the user approves the last checkpoint:

1. If a fix was committed with `--affected` after the last full gate, run the gate. If it fails, fix it in one more stage first.
2. Run `write-why` and commit its records.
3. Delete `docs/plans/<work>/` in its own commit.
4. Report what is left to test. It is no longer written anywhere.
