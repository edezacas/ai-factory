# delegate: move the bookkeeping to scripts and shrink the skill

**Status:** rewritten on 2026-12-19 with the user's goal. Step 1 is adopted. Step 2 is a design to review, and no code is written. Step 3 is proposed for dropping. Current state and next action are in [progress.md](progress.md).

## Goal

Reduce `delegate` and move to scripts all that they can do, so that the main session does not spend context it does not need. Judge every change by what it removes from that session.

The analysis, the conversation with the user and the judgement of what the implementer chose stay in the main session on purpose.

## Where the context goes

Read from 16 stored runs with a delegation, iterations 201, 204, 205 and 208. The tasks are small, and tokens are estimated at four characters each. The main session starts at about 17,000 tokens, most of it from the client, and grows by 15,300 at the median [7,700 to 39,400]. Every later call reads it all again, so a saved call counts as well as a saved token.

| What the main session does | How often | Weight |
|---|---|---|
| Reads the source of the scripts or the implementer's role | 9 of 16 runs, `stage.mjs` in all 9 | Up to about 2,500 tokens |
| Writes `PROGRESS.md` by hand | 16 of 16, one to three times | About 530 tokens written [240 to 980], sometimes in a call of its own |
| Loads `SKILL.md` | Always | About 1,750 tokens |
| Looks up the tree, branch, templates, plan and gate on load | Always, in one to three calls | Not separated from the reading of project code |
| Receives the implementer's reports | Always | 1 to 3 % of the context, 300 to 500 tokens a stage |

## Step 1: hold only the behaviour the implementer chose. Adopted

Released in `delegate` 0.19.0. The [decision](../decisions/delegate/only-chosen-behaviour-holds-a-stage.md) has the reason and [measurements.md](../measurements.md) the figures. The baseline of 2026-12-19 agrees with it. No open decision was committed without asking, and no settled stage was held.

## Step 2: scripts keep the order. To review

### A start script

New `assets/start.mjs`, run once on load. It replaces the separate lookups and gives no reason to open the other scripts.

- It prints only what changes the next move. That is uncommitted files, the current branch and commit, works in progress with their status and next step, whether `harness.json` exists, and the gate's result with its output only on failure.
- It ends with one line of usage per script, and with the empty templates when no work is in progress.
- With a dirty tree it stops before the gate, as the skill does today.
- It writes nothing in the project except the log the gate already keeps.

### `stage.mjs` writes `PROGRESS.md`

- The main session passes only what a script cannot know, which is each decision with who took it, the behaviour accepted and by whom, and what is left to test.
- The script fills in the rest. It takes the stage name, its checkpoint and the next stage from the table in `PLAN.md`, and the base and the review range from git.
- After the commit it prints the commit, the next step and, at a checkpoint, the range to review.
- It refuses to close a stage after two failed rounds until the main session passes the user's answer.
- It keeps the `review` lines of `.harness/log.jsonl` with `main` or `user`, which `tune` and case 14 read.

**Proposed change to the earlier idea:** no JSON state file. `PLAN.md` already has the stages and checkpoints, git has the bases and the log has the failures. `PROGRESS.md` stays the one file another session needs, now with a fixed form. A second copy of the state could disagree with it.

### A shorter `SKILL.md`

Last, once the scripts work. Remove the `harness.json` lookups, the recording rules for `PROGRESS.md`, the script usage and whatever else a script now does or checks. Keep the rules that need judgement.

### Left out

`check-plan.mjs`. It adds a step, and no measured failure shows that it would save context.

## Step 3: less text into the main session. Proposed for dropping

The full report would go to a file and the main session would get a summary. Reports are 1 to 3 % of the context in these runs, so there is little to gain. Reconsider it if larger scenarios show otherwise.

## Questions for the user

1. Is `PROGRESS.md` without a JSON state file right?
2. What counts as a failed round? The proposal is a failed gate or scope check when closing the stage. A correction the user or the main session asks for would not count.
3. When a stage is held for a question, should a script record it in `PROGRESS.md`, so another session can resume? Today the main session sometimes writes it by hand.
4. Can step 3 be dropped?

## Order of work

1. Settle the questions above.
2. Write `start.mjs` and the new `stage.mjs` with offline tests, without changing `SKILL.md`.
3. Change `SKILL.md` to use them, bump its version and rebuild. Record the decisions.
4. Compare, with the user's approval of the cost.

Build the start script and the stage script as separate commits, so that each can be measured or reverted alone.

## Measure

Compare plugin 0.24.0 with the change in cases 25, 26 and 27 on Claude Code, same version and both sides at once. Iteration 208 is the only case 25 evidence on 0.24.0, so the reference needs new runs.

- **Primary:** growth of the main session's context and its number of calls.
- **Also:** main session cost after the first delegation, total cost and time.
- **Must hold:** the product and process checks of the three cases, and a resumed work that continues from `PROGRESS.md` alone, which needs a new scenario.
- Agree on the smallest useful saving and the number of runs before launching.

Validate with scenarios and not in the user's projects. Case 11 is the long scenario if the small ones are not enough.

## Decided before

- Subagents stay native. No headless CLI for now, because long implementers exceed the limit of a foreground shell call, commands are denied without an approver, and the start is no smaller.
- The implementer finishes the stage and declares the behaviour it chose. The main session judges it before the commit.
- Internal decisions are accepted without reading the diff.
