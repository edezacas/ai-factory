# delegate: move the bookkeeping to scripts and shrink the skill

**Status:** rewritten on 2026-12-19 with the user's goal. Step 1 is adopted. Step 2 was measured on `delegate` 0.20.1, plugin 0.25.1. Fixes from its review are in 0.20.2 and 0.20.3, plugin 0.25.3. Its saving is not proven and the change stays. Step 3 is dropped. Current state and next action are in [progress.md](progress.md).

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

## Step 2: scripts keep the order. Agreed

### A start script

New `assets/start.mjs`, run once on load. It replaces the separate lookups and gives no reason to open the other scripts.

- It prints only what changes the next move. That is uncommitted files, the current branch and commit, works in progress with their whole `PROGRESS.md`, which a resumed session has to read anyway, whether `harness.json` exists, and the gate's result with its output only on failure.
- It names the `delegate/*` branches not merged into the current one, because a work left half done keeps its `PROGRESS.md` there.
- It runs the gate only when no work is in progress. A resumed work passed its checks when its last stage closed, and repeating them can take minutes in a slow project.
- It ends with one line of usage per script, and with the empty templates when no work is in progress.
- With a dirty tree it stops before the gate, as the skill does today, but first shows the work in progress and its pending question. A held stage always leaves uncommitted changes.
- It writes nothing in the project except the log the gate already keeps.

### `stage.mjs` writes `PROGRESS.md`

- The main session passes only what a script cannot know, which is each decision with who took it, the behaviour accepted and by whom, and what is left to test.
- It passes them as lines on standard input, because the shell would run anything in backticks inside a quoted argument.
- The script fills in the rest. It takes the stage name, its checkpoint and the next stage from the table in `PLAN.md`, and the base and the review range from git.
- After the commit it prints the commit, the next step and, at a checkpoint, the range to review.
- It runs the affected steps of the gate, or all of them when the user reviews after the stage, so the `--affected` option of this script is gone. A fix of a closed checkpoint runs the whole gate too.
- It refuses to close a stage after two failed rounds until the main session passes the user's answer, and then counts from zero. A failed round is a failed gate or scope check when closing the stage. Corrections asked by the user or the main session do not count, and neither do configuration errors such as an unreadable `harness.json`.
- When a stage is held for a question, one short call records the question in `PROGRESS.md`, so that another session knows a decision is missing.
- It keeps the `review` lines of `.harness/log.jsonl` with `main` or `user`, which `tune` and case 14 read.

**No JSON state file.** `PLAN.md` already has the stages and checkpoints, git has the bases and the log has the failures. `PROGRESS.md` stays the one file another session needs, now with a fixed form. A second copy of the state could disagree with it.

### A shorter stage table

`PLAN.md` and the task files stay in Markdown. People and agents read them, and they hold prose and code that JSON or YAML would make harder to write. A separate file with the stages would have to be kept in agreement with the plan, so it waits for real failures of the table.

- The table of `PLAN.md` keeps `#`, `Stage`, `What changes`, `Task file` and `Checkpoint`. `Behaviour to keep` and `Validation` go, because each task file already has them.
- The script finds the columns by name, so plans with the old table still work. It stops with a clear error if one it needs is missing or `Checkpoint` is not `yes` or `no`.
- The template changes together with `SKILL.md`. The assertion of case 1 that expects the removed columns in `PLAN.md` changes with it.

### A shorter `SKILL.md`

Last, once the scripts work. Remove the `harness.json` lookups, the recording rules for `PROGRESS.md`, the script usage and whatever else a script now does or checks. Keep the rules that need judgement.

### Left out

`check-plan.mjs`. It adds a step, and no measured failure shows that it would save context.

## Step 3: less text into the main session. Dropped

The full report would have gone to a file and the main session would have got a summary. Reports are 1 to 3 % of the context in these runs, so there is little to gain. Reconsider it if larger scenarios show otherwise.

## Order of work

1. Write `start.mjs` with offline tests, without changing `SKILL.md`, and review it with the user.
2. Write the new `stage.mjs` the same way.
3. Change `SKILL.md` and the `PLAN.md` template to use them, bump its version and rebuild. Record the decisions.
4. Compare, with the user's approval of the cost.

Build the start script and the stage script as separate commits, so that each can be measured or reverted alone.

## Measure

Compare plugin 0.24.0 with 0.25.1 in cases 25, 26 and 27 on Claude Code, same version and both sides at once. Iteration 208 is the only case 25 evidence on 0.24.0, so the reference needs new runs.

- **Primary:** growth of the main session's context and its number of calls.
- **Also:** main session cost after the first delegation, total cost and time.
- **Must hold:** the product and process checks of the three cases, and a resumed work that continues from `PROGRESS.md` alone, which case 28 covers in the suite `delegate/resume`.

Agreed with the user on 2026-12-20, before any run:

1. One run of each case on 0.25.0, about $1.10, to see that the agent understands the scripts.
2. Five runs a side of cases 25 and 26 and three of case 27, both versions at once, about $9. The user skipped it on 2026-12-20, because both success and a neutral result keep the change and nothing pointed to a worse one.

- **Success:** the main session's context grows at least 10 % less at the median, with no more calls and no more cost.
- **Neutral:** the change stays, because the order and the record no longer depend on the agent remembering the rules.
- **Worse, or a check that passed before fails:** correct it or revert it.

Validate with scenarios and not in the user's projects. Case 11 is the long scenario if the small ones are not enough.

## Decided before

- Subagents stay native. No headless CLI for now, because long implementers exceed the limit of a foreground shell call, commands are denied without an approver, and the start is no smaller.
- The implementer finishes the stage and declares the behaviour it chose. The main session judges it before the commit.
- Internal decisions are accepted without reading the diff.
