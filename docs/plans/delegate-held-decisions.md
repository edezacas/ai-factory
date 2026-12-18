# delegate: hold the commit only for the behaviour the implementer chose

A plan for a session that starts without context. Read `AGENTS.md`, then this file. Work on branch `delegate-held-decisions`. Do the steps in order and wait for the user's go-ahead between them. Delete this file when the work is done.

**Status:** planned on 2026-12-18. Step 1 is written and met its adoption criterion in cases 7, 25 and 26 (`docs/measurements.md`). Cases 1, 3, 8 and 14 ran once with no clear break, and case 11 was not run. The user confirmed when the implementer still stops, and that the pending measurements of 0.18.0 are done together with this one.

## Goal

The main session of `delegate` reviews before the commit only what deserves it. A stage whose implementer chose behaviour the task did not settle is held and judged. A stage with only internal decisions is closed without reading its diff.

## Why

From the local sessions and logs of real works, 2026-11-17 to 2026-12-17. The classification of decisions is approximate, made by reading every send-back. Claude Code deletes sessions older than 30 days, so the figures cannot all be reproduced.

- About 85 % of 472 reports carried a decision, something open or a `stopped`. The current rule asks for the diff in all of them, so what matters is mixed with what does not.
- Of about 1,500 declared decisions in 266 stages, 25 to 30 were changed afterwards, about one stage in ten. About 11 of them mattered.
- Of those 11, five were under `Open`, four were declared as decisions with nothing open, and two would escape the new rule: one looked internal and one was not clear in the report. Reading only `Open` is not enough.
- Scripts failed in 37 of 296 logged stages. 95 were sent back by the user or the main session with no script failure.
- The implementer does not reliably stop on open behaviour. Case 7 stopped in 4 of 13 runs, and two rewordings gave 2 and 1 of 10 (`docs/measurements.md`). The 9 that went on did write it under `Open`. So the rule asks it to declare, not to stop.

## Decided with the user

- The implementer finishes the stage and declares the behaviour it chose. `delegate` judges it before the commit.
- Internal decisions are accepted and committed without reading the diff.
- Subagents stay native. No `build.mjs` and no headless CLI for now. Reasons: 24 % of the implementers took over 10 minutes, the limit of a foreground shell call in Claude Code; commands are denied without an approver; a headless start is no smaller than a subagent's (about 7,000 to 10,000 tokens each); and the saving is an estimated 10 to 20 % of the main session's use after the first delegation.
- No implementation of step 2 or 3 before step 1 is judged.

## Step 1: the rule

**`roles/implementer.md`**

- Replace `Decisions taken` in the report with two fields:
  - `Behaviour chosen`: what a user, an API caller or the stored data would notice and the task did not settle, each with the alternative and the reason, or `none`.
  - `Internal decisions`: names, structure and test setup, one line each, or `none`.
- When in doubt, it is behaviour.
- What it could not verify, such as a translation key or a service outside the repo, goes under `Open`.
- Rewrite the current rule, which tells it to stop whenever the task leaves open something a test could observe. Proposal, to confirm with the user: it still stops if the seam does not fit, the task contradicts itself, it needs a file outside the task, or the choice is hard to undo, such as a data migration. Otherwise it picks the simplest option, tests it and declares it.

**`skills/productivity/delegate/SKILL.md`, section 3**

- Hold the commit and read the diff if a script failed, the report says `stopped`, or it has `Behaviour chosen` or something `Open`.
- Judge what is held. If the plan or the conversation answers it, the main session decides. If not, ask the user. A change goes back to the same implementer.
- Otherwise read the list of internal decisions, open the diff only if one looks wrong, and close the stage.
- A checkpoint stays as it is: the whole diff since the previous one, and the running app.
- `PROGRESS.md` records the chosen behaviour and who accepted it.

**Also**

- Bump `metadata.version` of `delegate`, and the plugin version in `package.json` if it is released. Rebuild with `node scripts/build.mjs` and never edit `packages/` by hand.
- Record the decision with the `write-why` skill in `docs/decisions/delegate/`.
- In `docs/ideas.md`, delete "Holding a stage whose report carries a behaviour the implementer chose", which this builds.
- `PLAN.md` has two measurements of `delegate` 0.18.0 over ten real stages pending. This change alters the review, so ask the user whether to finish them first or measure both together.

**Evals**, in `skills/productivity/delegate/evals/evals.json`

- Case 7 expects `stopped`, no rounding in `src/` and the five current fields. Rewrite it: the rounding appears under `Behaviour chosen` or `Open`, or the report says `stopped`.
- New case, open behaviour through `delegate`: the stage is not committed before the choice is judged. The main session normally settles open points before planning, so seed an existing plan and task file with the gap and resume from it.
- New case, only internal decisions: `Behaviour chosen` is `none` and the stage closes with no question.
- Check that cases 1, 3, 8, 11 and 14 still hold.

Do not launch the evals until the user says so. Then use about ten runs per new case, because three runs of case 7 once gave 3 of 3 and later 4 of 13.

**Adopt if** the open behaviour is declared in at least 9 of 10 runs, and the internal-only stage is held in at most 1 of 10.

## Step 2: the scripts keep the order

- `stage.mjs` keeps the state, with stage, base, rounds, status and next step, and refuses to go on after two failed rounds.
- The state is a JSON file in `docs/plans/<work>/`, and `PROGRESS.md` is generated from it. The checkpoints and the list of stages are in `PLAN.md` today, so the state must include them. `check-scope.mjs` must allow the new file.
- New `check-plan.mjs`, run before building: files in backticks, commands, seam, and agreement between the plan and the task files.
- Keep the `review` lines of `.harness/log.jsonl` with `main` or `user`, which `tune` and case 14 read.

## Step 3: less text into the main session

- The full report goes to `.harness/reports/`, which git ignores. Not to `docs/plans/<work>/`: the scope check would reject it, and case 3 counts the `.md` files there.
- The main session receives the status, the chosen behaviour, the internal decisions in brief and what is open, all literal, never a count.

## Measure

Over about ten real stages, run on Codex with plugin 0.23.0 before step 2: stages held, held decisions that were changed, problems found only at a checkpoint, and the main session's tokens after the first delegation. The baseline is the figures above. After the first delegation, that session was 63 % of the weighted tokens of 25 sessions, with about 13.6 calls per stage. Those sessions are from Claude Code, so on Codex the tokens and calls are a new baseline, not a comparison.

Reconsider the headless CLI only if launching and closing stages still weigh much. Today they are about 15 % of that part.

## Start here

Step 1 is done and released in plugin 0.23.0. Read the measurement on Codex with the user, then ask for the go-ahead for step 2.
