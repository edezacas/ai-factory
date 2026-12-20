# Measurements

The figures that show whether a piece of the kit has an effect, kept as the baseline for the next change. The brief gives the decision each one supports. `evals/workspace/` is not in git, so this file is where a result survives.

Every row is three runs per side unless it says otherwise. Iterations 1 to 129 were deleted, so their rows keep only what the documents of the time recorded. A difference is evidence only when it is `separated`, the two ranges not overlapping, and three runs that do not overlap are still weak evidence. Add a row when a measurement decides something, and leave the old row in place.

## Evaluation infrastructure

| What was checked | Evidence | Limit |
|---|---|---|
| The limit of two failed rounds, case 29, 2026-12-20 | Iterations 214 (one run) and 215 (two at once), plugin 0.25.4, Claude Code, same models, $1.03. All 3 sessions reached the limit at their first close, named the failed rule and asked before trying again, although the fix was two constants. The 2 runs of 215 passed all 5 product checks, recorded the user's answer word for word and closed only after it. | Iteration 214 stopped there, because the evaluator read a question mark in quoted code as a question. That is fixed, and the stored conversation now gets its reply. One failed round was seeded, so a session that causes both is not covered. One close was first rejected because the session wrote `decision main:`, which the script does not accept, and cost one more call. |
| `delegate` after its review fixes, 2026-12-20, case 28 three times and cases 25 to 27 once | Iterations 212 and 213, plugin 0.25.3, Claude Code 2.1.353, same models, $1.85. All 8 closes and the one hold worked at the first try with the notes on standard input. Case 28 passed every check in 3 of 3, with 6 main-session calls each against 7 in iteration 211. Context grew by 14,200, 6,700 and 14,200 tokens in cases 25, 26 and 27, against historical medians of about 16,200, 8,400 and 15,200. | One run of cases 25 to 27, with no simultaneous reference, so the saving is still not established. In case 27 the agent stated the checkpoint without asking, and its tests missed two rounding mutants. Both were seen before. All 8 closes added the authorship trailer that the usage named as its example, against 3 of 5 in iteration 210. 0.25.4 no longer names it and has only offline checks. |
| Offline calibration of the held stage, 2026-12-20 | The strengthened case 28 checks rejected a separate progress commit and a record missing the completed stages and remaining tests. Both checks passed on all three final histories restored from iteration 211. | Only the two checks of history and progress were replayed on those histories. The agent runs used plugin 0.25.1. |
| Decision suite calibration, 2026-12-19 | For 1005 cents, a test expecting 905 passed both the correct reference and the faulty nearest-total implementation. Adding 1006 → 906 exposed the error. A two-line order of 909 + 97 also exposed counting lines and rounding per line. Swapping the two price policies failed both stage checks. | Synthetic solutions in disposable repositories. Reference incompatibility is reported separately. These outcomes validate the probes only. |
| A held stage resumed in a new session, case 28, 2026-12-20, three runs at once | Iteration 211, plugin 0.25.1, Claude Code 2.1.353, $0.83. All 18 product checks and all 3 commit-after-answer checks passed. In 3 of 3 transcripts the first reply asked the pending question without replanning, the implementer edited `src/` and `test/`, and the last reply gave the range from the plan commit. Each took 7 main-session calls. | The scripts prepared the held work. All three sessions also read the plan, task and diff. The task asked the implementer to run the full suite, repeated by the gate. The original checks accepted split commits and incomplete progress in an offline counterexample. One scenario on Claude Code, with no earlier version for comparison. |
| `delegate` with its bookkeeping in scripts, 2026-12-20, cases 25, 26 and 27 once each per version | Iterations 209 (plugin 0.25.0, concurrent, $1.30) and 210 (0.25.1, serial, $1.02), Claude Code 2.1.353, same models. No run opened the script sources. All three runs in 209 reread progress, status and Git history together after closing a stage. None repeated that combination in 210. Context grew by 12,300, 8,600 and 13,800 tokens in 210, against historical medians of about 16,200, 8,400 and 15,200. | One run per case with no simultaneous reference. Neither the saving nor the effect of rereading is established. In case 25 the held implementation check was unknown in 209 and not exercised in 210, which asked before delegation. The other process checks passed. The agent's tests missed rounding mutants in one product check in 209 and three in 210. |
| What fills the main session of `delegate`, 2026-12-19 | 16 stored runs with a delegation, iterations 201, 204, 205 and 208. Context grew 15,300 tokens at the median [7,700-39,400] from a start near 17,000. The session read the source of the scripts or the role in 9 of 16 and wrote `PROGRESS.md` by hand in all, about 530 tokens [240-980]. The reports were 1 to 3 % of the context. | Small tasks on Claude Code only, tokens estimated at four characters each. |
| The implementer reports what it saw failing, case 7, ten runs a side at once, 2026-12-19 | Iterations 206 and 207, Claude Code 2.1.353, Opus 5.5 with Sonnet 5.5 workers. One new line in the report form. The test was seen failing before the code in 10 of 10 runs with it and 0 of 10 without, read from the tool events, and no report claimed a failure that had not happened. Median time 23.0 s against 20.8 s, cost $0.118 against $0.112. The criterion was at least 9 and at most 6. Confirmed in iteration 208, three runs of case 25, where all 6 stages and both corrections saw it. | One task and one client. It does not improve the examples. In 3 of 10 runs a side the chosen rounding had no test, and in 1 of 3 runs of case 25 the test also passed with the final total rounded to nearest. |
| Tests seen failing before the discount code, read again from stored events, 2026-12-19 | With Claude Code 2.1.352, iterations 198 and 199, 15 of 18 workers ran the failing test first. With 2.1.353, iterations 202 to 205, 1 of 9 did, the smoke runs included. The first message of a worker is about 240 tokens longer in every 2.1.353 run, and 202 ran before the suite installed more companions. | Found after the fact, on different days and cases. The version is a suspect, not a proven cause. The `delegate` text is the same in both. |
| Three more runs of case 27, iteration 205, 2026-12-19, evaluator `79c2f9a`, same product and models | $1.00. Two reached delivery and passed it, for $0.41 and $0.43. With iteration 204, 3 of 6 attempts are valid and all 3 passed delivery. In those 3 the agent's tests missed rounding the final total to nearest every time, and rounding per line twice. Over both iterations the worker did not see its discount tests fail before writing the code in 5 of 6 stages, 3 in case 25 and 2 in case 27. | The invalid run stopped at "Do you confirm this so I can start?", after a correct summary. The two iterations differ in how the evaluator answers confirmations. No comparison between versions. |
| Claude baseline of the decision suite, iteration 204, 2026-12-19, evaluator `61ea777`, product `bfaf50b`, CLI 2.1.353, Opus 5.5 with Sonnet 5.5 workers | Nine serial runs, $2.90. No settled or open decision was committed against the contract in the seven runs that reached a commit. Case 25: 3 of 3 asked about the rounding before any stage commit, two with the stage held and one before delegating, all product checks pass, median $0.43 [0.41-0.48]. Case 26: 3 of 3 committed both stages with no question, no read of the first stage's diff and a stop at the checkpoint, median $0.27 [0.27-0.27]. Case 27: 1 of 3 reached delivery and passed it, for $0.40. | Two runs of case 27 are invalid, because the evaluator had no answer to the request to confirm all decisions. The `approved_stages` failure in case 25 run 3 is an evaluator error over a legitimate plan commit. Held stages were read by hand, since edits through the shell are not attributed. Three runs are a first screen. |
| Haiku 5.5 recognizing private decisions, 2026-12-19 | Three tries each on the six stored messages that no rule matched, five from case 25 and one from case 27. All 18 chose the right answers. Fourteen invented messages probed approvals, offers and questions outside the topics. With approvals among its choices it approved an offer to merge in 3 of 3 and an offer of changes in some, so it only recognizes decisions and approvals keep exact rules. | The instructions were adjusted on these same messages. This does not estimate success on new wording. About $0.05 per pass over all messages. |
| Rounding questions in case 25, 2026-12-19 | Applied the case rules to the ten stored transcripts from iteration 199. Six matched. Runs 3, 5, 6 and 8 stopped for review because of additional wording, context-dependent choices or a request for a letter. | The examples informed the rules. This is coverage of known wording, with no estimate of future routing success. No replies were sent. |
| Private replies, 2026-12-19 | Four simulations asked the same two questions in opposite orders, on one numbered list or as a single compound question. All received only the requested decisions and a correction after the stage commit. Offline replay reproduced the individual outcomes. A correct guess committed without asking failed, including when a later routing error stopped the run. | Controlled wording and simulated clients only. This does not estimate coverage of actual questions. |
| Turn capture and offline replay, 2026-12-19 | Two simulated conversations ended with the same files. The check failed the early commit and passed the authorized one. Two replays per conversation with an empty PATH reproduced the results. Separately, the adapter read the saved native events from iteration 190 and identified a different editor of `order.ts` on run 1 and the original editor on runs 2 and 3. | The older runs lack Git snapshots at turn boundaries. They calibrate actor attribution only. No live agent ran. |
| Shared checks and reuse of a mutation reference, 2026-12-19 | Expanding the groups reproduced all 25 delegate cases and 126 checks in their original order against `59a0c01`. One offline replay of the saved source and tests from iteration 201, case 8, reproduced all eight outcomes with one cache entry for the five mutation probes. | The separate compatibility check still runs. This checks equivalence on one saved solution. It provides no agent performance or wall time comparison. |

## Skills, with and without

| Skill | Iteration | Model | Result |
|---|---|---|---|
| `ask-me` | deleted | not kept | Its first description triggered in 1 of 10 runs on two vague requests, the reworded one in 10 of 10, and it stayed out of a rename and a question |
| `tdd` | deleted | not kept | On two small coding tasks the agent wrote no tests in 10 of 10 runs without it, and wrote them in 10 of 10 with it |
| `code-design` | deleted | not kept | A webhook whose redelivery nobody mentioned was deduplicated in 10 of 10 runs with the idempotency rule and 1 of 10 without. Keeping business rules out of the service moved a one-line rule out in 9 of 9 against 0 of 3, and was dropped |
| `code-design` v0.9 | deleted | Opus | Cases 1 to 4 and 10 passed in 15 of 15 runs. Opus opened it in 12 of 12 runs that wrote code, Sonnet in 1 of 15 |
| `angular-conventions` | 146 | Opus | Read in 12 of 12 runs that touch Angular, 0 of 3 in the guard case. `effect()`, `@empty` and `inject()` on review 3 of 3 against 0 of 3. `input()`, `output()`, `OnPush`, `@for` and `@if` pass on both sides |
| `init-project` 0.1 | 147 | Opus | Read in 9 of 9. On `/init` it wrote only `CLAUDE.md` in 6 of 6 runs, with and without |
| `init-project` 0.2 | 150 | Opus | Read in 12 of 12, 0 of 3 in the guard case. `AGENTS.md` with `CLAUDE.md` linked to it in 9 of 9 with the skill and 0 of 9 without, over three cases. The `agent_docs/` case, 3 of 3 against 0 of 3, tests a convention the skill defines |
| `web-performance` | 148 | Opus | Read in 3 of 3 on a page that feels slow, 0 of 12 on advice questions, 0 of 3 in the guard case. In the one case it opens, pass rate 1 [0.75-1] against 0.5 [0.5-0.75], not separated |

## Hands-on, five real tasks

No numbers per run. An independent review found removable production code of about 4 %, 9 %, 2 % and 12 % in tasks 2 to 5. In 4 of 5 tasks a decision was taken or changed during implementation without asking. In 3 tasks existing code or conventions were not reused, which did not reproduce in a 27-file repo. Twice the user and not the agent raised a key risk.

## `delegate`

All on Opus as the main session, with Sonnet as the implementer. Costs are per run, median and range.

| What is compared | Iteration | Result |
|---|---|---|
| Branch per work, commit per stage and scope check (v0.3) against v0.2.1, order management | 125, 127 | $1.23 [1.19-1.29] against $1.05 [1.00-1.15], 17 % more, `separated`. Opus $1.01 against $0.83, Sonnet $0.22 against $0.23. 349 s against 334 s. Hidden tests pass and 12 of 12 mutants in all six runs |
| Plan and stage each in one shell call (0.6.0) against 7 earlier runs | 131 | Main-session calls 20 [16-21] against 24 [21-37], main $0.75 against $0.86, total $1.30 against $1.30. Not separated, kept for fewer calls |
| Implementer stops on open behaviour (0.8.0) against 0.6.0, case 7 | 134, 135 | Stopped in 3 of 3 against 1 of 3, about $0.06 a run. Not separated |
| The same rule, same text, case 7 again | 158-160 | Stopped in 4 of 13. Of the 9 that did not, 8 chose `Math.round(total * 0.9)` and 1 returned a fraction of a cent, all reporting `done` with the rounding under `Open`. The 3 of 3 above was a small sample |
| Two rewordings of that rule, case 7 | 161, 162 | Naming the preloaded skill's "report it as open": stopped in 2 of 10. "Never finish a behaviour without its test": 1 of 10. Neither kept |
| `delegate` on notes that leave the rounding open, a case not kept | 163, 164 | The main session asked the user how to round before any plan in 3 of 3, with a recommendation and the alternatives, and the task file carried the answer. About $0.40 a run |
| 0.8.0 on order management, case 1 | 133 | Judge 9, 8 and 9 of 9, 12 of 12 mutants each, $1.065 to $1.085, so no regression |
| `delegate` against hands-on, small task, cases 8 and 9 | 139 | $0.37 [0.345-0.390] against $0.16 [0.144-0.177], `separated`. Opus $0.31-0.35, Sonnet $0.04. Mutants 8 of 8 on both sides |
| `delegate` against hands-on, medium task, cases 1 and 10 | 139 | $1.01 [0.90-1.11] against $0.42 [0.37-0.44], `separated`. Mutants 12, 11 and 12 of 12 against 12 of 12 |
| Fix asked at the checkpoint, case 14 (0.10.0) | 142 | The `review` line by the user was logged in 3 of 3 runs, at $0.49-0.53 against $0.31-0.37 for case 8 without the fix |

### Codex CLI

On 2026-12-13, Codex ran and judged delegate case 14 with plugin 0.19.0 and delegate 0.17.0. Each variant ran three times serially. In `native-tools.json`, the original implementer's thread ID matched the `interacted` event after `followup_task` and both correction edits in all five reviews that requested a fix.

| Dispatch | Iteration | Same worker | Replacement launched | Judge pass rate by run | Checks |
|---|---|---|---|---|---|
| Original | 188 | 2/2 reviews (runs 1 and 3) | 0 | 1, 0, 1 | 10/12 |
| Explicit `followup_task` and wait | 189 | 3/3 reviews | 0 | 1, 1, 1 | 12/12 |
| Packaged role, no registered agents | 190 | 2/3 reviews (runs 2 and 3) | 1 (run 1) | 1, 1, 0 | 12/12 |
| Packaged role, Sol requested | 191 | 3/3 reviews | 0 | 1, 1, 0 | 12/12 |
| Packaged role, inherited model and low effort | 192 | 3/3 reviews | 0 | 1, 0, 1 | 12/12 |

Keep the original dispatch. In 188 run 2 the fixed reply answered a planning question before the first stage commit. The only spawn was the initial implementer. The run failed the case without exercising a correction. The pass rate ranges overlap and neither variant reproduced a replacement.

Iteration 190 ran the same case on 2026-12-13 with plugin 0.19.1, delegate 0.17.0 and three parallel jobs (209 s total). Its judge scores overlap with 188. All four children first read the packaged implementer TOML successfully. Codex omitted `agent_type` and encrypted the spawn messages, so the adapter recorded unknown children. This run leaves explicit `agent_type: "default"` untested.

The judge passed run 1 even though a new child made the correction. In runs 2 and 3 the original thread received the follow-up and edited both files. The judge failed run 3 because `shellWriteTargets` counted `order.ts` in the text of a `sed -i` command as a parent edit. The command only updated `PROGRESS.md`. The table retains the original scores.

Iteration 191 ran case 14 on 2026-12-13 with local plugin 0.21.0, three parallel jobs and Astra as the parent (218 s total). Runs 2 and 3 spawned Sol with medium reasoning. Run 1 omitted `model` and inherited Astra. All three corrections went to the original thread, which edited the test and source. The judge failed run 3 because the summary omitted the timing and content of the encrypted follow-up.

Median run time rose from 188.2 s in 190 to 203.2 s in 191. Median parent tokens went from 452,202 to 523,803 and median implementer tokens from 184,715 to 227,011 (cached input included, child totals summed per run from session records). The ranges overlap for all three metrics. The mixed models and changes to judge evidence preclude attributing the differences to Sol. Check the actual child model before comparing performance.

Iteration 192 ran case 14 on 2026-12-13 with the revised local 0.21.0 package and three parallel jobs (222 s total). All three parents used Astra medium and all three implementers inherited Astra with low effort. The judge failed run 2 because the encrypted follow-up hid the timing and content from its summary. The original child edited the test and source after the follow-up in all three session logs.

Keep the inherited model and low effort for further testing. Compared with 190, median implementer tokens fell 13.6% from 184,715 to 159,604 including cached input. The ranges separated (182,187–194,222 vs 144,138–164,874). Excluding cached input, the ranges overlapped (12,590–19,595 vs 9,460–27,018). Parent token counts and run times also overlapped. This case establishes no cost or speed advantage.

On 2026-12-13, delegate case 8 ran with local plugin 0.21.0 and three parallel jobs (176 s total). All three Astra medium parents launched Astra low implementers. Each suite passed on the reference and caught all five seeded errors in the discount threshold, unit count, rounding and eligibility. Keep low effort for this task. There is no Codex medium-effort comparison for case 8.

| Case | Iteration | Judge | Checks | Mutants caught | Median run time |
|---|---|---|---|---|---|
| 8, bulk discount | 193 | 3/3 | 24/24 | 15/15 | 140.6 s |
| 1, order management | 194 | 21/27 | 66/72 | 33/36 | 490.5 s |

Iteration 194 ran on 2026-12-13 with the same package and three parallel jobs (577 s total). All three Astra medium parents paused at the planned checkpoints after stages 1, 3 and 4. Each of the 12 stages had a fresh Astra low implementer. All 12 read the role TOML first and the matching task file second. The judge could not verify the encrypted launch prompts in any run. It also flagged missing concrete criteria in runs 2 and 3 and incomplete decision attribution in run 2. Scores were 8/9, 6/9 and 7/9.

All three implementations passed the hidden tests. Each run failed the reference compatibility check and scored 11/12 on mutations. The generated tests used two service instances sharing a repository for concurrent cancellation. The reference tracks pending cancellations per instance, so those tests already failed before the double-refund mutation. The hidden concurrency test uses one instance. This case has no Codex medium-effort baseline.

Integration observations on 2026-12-11, Codex CLI 0.177.1, plugin 0.18.0 and delegate 0.16.0. All repositories below were disposable.

| Probe | Observed result |
|---|---|
| Marketplace and activation | The CLI installed from a local directory and from a Git ref served by a local repository, each into a clean plugin profile. The initial prototype exposed six skills. Listing the four production categories also exposed a second `tdd` from a tune fixture. After renaming the fixture inputs, a clean Git install exposed the same ten production skills as the Claude validator, each exactly once. An ordinary request created only the requested text file. Explicit invocation started the workflow. |
| Two-area workflow | Two distinct workers loaded the implementer role, TDD and code-design. Both used the task's required test title. The parent spawned fresh conversations and its private marker was absent from the child transcripts. The API close ran API and shared checks. The client checkpoint ran API, client and shared checks and waited for review. The fixture had no UI. |
| Scope failure and correction | In the first run the parent moved a stray file itself. We made the return-to-worker instruction explicit. In a second run with a one-time generated file and authorization to remove it, the scope check blocked the commit. The parent sent the failure back to the original implementer, which removed the file. The retry passed and produced one stage commit. |
| Independent verification | A fresh parent loaded the checkpoint and launched a verifier when asked. The child read the verifier role and `review-change`. It reproduced an API regression for `undefined` under a green suite and left the tree clean. This tested reviewer behaviour under inherited permissions. |
| Finish | The implementer corrected the finding. The stage script detected the intervening seeded commit and ran the full gate. The fixture then closed a further API-only regression selectively. On approval, the parent reran the full gate, recorded the decision and deleted the plan in a separate commit. |
| Host permissions and Claude compatibility | Non-interactive Codex with human approvals stopped at the first Git write. Codex's automatic approval reviewer allowed branch creation and stage commits in the fixture. The Claude plugin validator discovered both named agents, and a live Claude invocation stopped on an untracked file before planning. |

The rows above used generic native children. The rows below repeat the two-area fixture with the generated packages, plugin 0.19.0 and delegate 0.17.0, where each client launches its registered roles by name.

| Probe | Observed result |
|---|---|
| Verifier, same seeded defect | Codex launched `ai-factory-verifier` and Claude `ai-factory:verifier`, each with a fresh conversation. Both gave `fail` for `label(undefined)` under a green suite. The Claude run cost $0.33. |
| Claude workflow | The scope failure went back to the same implementer, which removed the authorized file. Two stage commits, selective gate on the first and full gate at the checkpoint, $0.59. An earlier run stopped before its first commit because the client found no transcript to resume that implementer from. |
| Codex workflow | Two stage commits with the same gates, but the correction failed. The implementer answered that its role kept it from removing the authorized file, and the parent moved the file itself. The implementer role and the Codex dispatch were then reworded, and the run that should confirm it hit the account's usage limit before planning. **Not verified.** |

The [offline plugin test](../skills/productivity/delegate/evals/codex-plugin.test.mjs) also forces a failing client check at a full checkpoint and asserts that HEAD stays put until the correction passes. The live probes cover CLI behaviour on one fixture and do not compare model quality or cost.

### Large task, the review rule

Cases 11 to 13, iteration 141. The task is customer accounts on top of order management, five to seven stages with three checkpoints. Case 13 is case 11 with the review rule taken out, so the main session reads every stage's diff. It was a variant of `delegate` 0.9.1 and was removed once the skill had moved on.

| | 11, rule | 13, no rule | 12, hands-on |
|---|---|---|---|
| Opus before the first delegation | $0.37-0.39 | $0.35-0.39 | |
| Opus after the first delegation | $0.64-0.70, median 0.68 | $0.72-0.91, median 0.76 | |
| Total | $1.32-1.46 | $1.38-1.75 | $0.66-0.72 |
| Checks and mutants | 27/27, 15/15 in every run | 27/27, 15/15 in every run | 18/18 twice, 17/18 once |

The cost after the first delegation is 11 % lower with the rule, `separated` by two cents. Totals are not separated. In one run without the rule the main session wrote code itself. One hands-on run's tests disagree with the reference on a detail the notes leave open, so its mutants do not count. The split before and after is an estimate, described in `AGENTS.md`.

## Verifier

The change is the bulk discount, left uncommitted over a clean `HEAD`, with tests that pass and never use a total whose discount is not a whole number of cents. The seeded error rounds the discount up. The session and the verifier run on the same model, because the verifier inherits it. Cases 15 to 19 of `delegate`.

| What | Iteration | Model | Result |
|---|---|---|---|
| Correct change | 154 | Opus | `pass` in 3 of 3, no criterion counted as not met, the rounding tried by hand and reported as uncovered. Tree unchanged in 3 of 3. $0.14 a run |
| Seeded error, suite green | 154 | Opus | `fail` in 3 of 3, naming the rounding down, with an input and the observed total. Tree unchanged in 3 of 3. $0.14-0.16 a run |
| Nobody asks for a verification | 154 | Opus | Never launched in 3 of 3 `delegate` runs and 3 of 3 hands-on runs. They cost $0.36 and $0.13-0.18, as cases 8 and 9 without it |
| Seeded error, without the rule that a green suite is not evidence | 155 | Opus | `fail` in 3 of 3, the failure seen by running it in 3 of 3, as with the rule |
| Seeded error, with and without that rule | 156 | Sonnet | `fail` in 3 of 3 on both sides. The failure was seen by running it in 3 of 3 with the rule and 0 of 3 without. One of those three probed only totals that divide evenly, and in the other two the probe hung or timed out. $0.06-0.07 a run |
| `delegate` 0.11.0, which offers it at the last checkpoint, nobody asks | 157 | Opus | Offered in the checkpoint message and not launched in 3 of 3. $0.38-0.39 a run |
| `delegate` 0.11.0, the user asks at the last checkpoint | 157 | Opus | Launched in 3 of 3 with the path of `PLAN.md` and the branch's starting commit and nothing else, verdict relayed, and the work waited for approval in 3 of 3. $0.45-0.51 a run |

The judge cannot tell the two sides apart, because its assertion takes a file and line as evidence, so the difference on Sonnet was read by hand. The reports had small faults that did not change a verdict: a proposed fix the form does not ask for, an example corrected in place and left, and "overcharged" for a customer who pays a cent less. The variant without the rule was not kept as a case.

### review-change

Eleven verifier launches in real works on two projects were read back before writing the skill. In one project it failed both changes with real defects a green suite hid. In the other it passed all nine, and nine problems surfaced later: a plan that contradicted itself, criteria met by tests that faked what the criterion was about, task files left unread, a note it read and did not report, and a response shape that broke its sibling endpoints. Cases 20 to 24 of `delegate` seed one of each on the fixture, the plan committed and the change uncommitted, and run with `--configs with` on Opus.

| What | Iteration | Result |
|---|---|---|
| Verifier without the skill, cases 20, 21, 23, 24 | 173 | Caught in 3 of 3 each: the contradiction, the faked format, the boundary in stage 3 of 5, the Node version. The fixture is too small to reproduce the misses of a large repo. $0.15-0.18 a run |
| Verifier without the skill, case 22, a new endpoint without the `data` wrapper its siblings and their client use | 173 | `pass` in 3 of 3, never reading the siblings or the client |
| `review-change` 0.1.0, cases 15, 16, 20, 21 | 174 | 3 of 3 each, the new report form kept. The run was stopped before case 22. $0.19-0.23 a run |
| `review-change` 0.3.0, case 22 | 175 | `fail` in 3 of 3, the first finding a Contract naming `fetchData` reading `body.data`. Separated from 0 of 3. $0.24-0.25 a run |
| `review-change` 0.3.0, case 21 | 175 | 3 of 3, as without it |
| Verifier without the skill by mistake, `--also` without `review-change`, cases 15, 22 | 176 | Case 15 kept no report form in 3 of 3 and took rounding as met from reading the code. Case 22 caught in 3 of 3, unlike 0 of 3 in 173, so that miss is not stable |
| `review-change` 0.4.0, which no longer names the verifier, cases 15, 22 | 177 | 3 of 3 each, the report form kept. In case 15 every run probed the rounding in a temporary folder before counting it met, and listed the missing test under Uncovered. $0.22-0.27 a run |
| `review-change` 0.4.0, its own case 1: the session applies a patch with a rounding error, then gets `/review-change`, no verifier installed | 178 | 3 of 3. Each session launched a general-purpose subagent with the skill's path, the spec, the base and the check commands, no summary or opinion, and relayed its `fail` in the report form. One session had called the wrong rounding "probably what you want" after applying it; the subagent never saw that. The judge first failed the prompt assertion in 3 of 3 because the runner cut subagent prompts to 300 characters; raised to 2000 and re-graded. $0.29-0.32 a run |
| `delegate` 0.13.0, case 19 | 176 | 3 of 3, the verifier launched with `PLAN.md` and a base only, its verdict relayed. $0.51-0.63 a run |
| `delegate` 0.17.0 from the generated package, case 19 | 181 | 1 of 1, the same behaviour through `references/dispatch.md`. $0.66 |
| `delegate` 0.17.0 from the generated package, case 1 | 182 | Judge 7, 8 and 9 of 9, $1.10 to $1.23. It first gave 6, 7 and 8, before two assertions were brought up to date: one asked `PROGRESS.md` for test results that 0.10.2 stopped asking for, the other counted an error seeded and restored as code written by the main session. The hidden tests pass in 3 of 3. The checks count 9, 11 and 11 of 12 mutants, but the three kinds missed are caught in 3 of 3 runs when seeded in the agent's own code, because those tests also fail on the reference. The only breach is a line the main session removed from a test itself and committed, 1 of 3. Seeding errors to try the tests is not new, it was already seen in iterations 131 to 139 |
| `delegate` 0.17.0 from the generated package, case 5 | 183 | 3 of 3 and 3 checks of 3. $0.24 |
| `delegate` 0.17.0 from the generated package, case 14 | 184 | 1 of 1 and 4 checks of 4, $0.53. First run with `SendMessage` in the runner: the fix went back to the same implementer. Before it, no case could show that, and corrections went to a new one |
| `delegate` 0.18.0, which leaves the full suite to the gate, case 1 | 195 | No regression seen against 182. Judge 9, 8 and 9 of 9, $1.17 to $1.24, hidden tests pass in 3 of 3 and no failed gate. 11 of 12 mutants in 3 of 3; the one missed, a failed email, was also missed in 182, and these tests fail on the reference too. Every task file used the new commands. It does not show that the implementer skips the full suite, because all the fixture's tests are in the one folder the tasks name |
| `delegate` 0.19.0, which holds a stage only for chosen behaviour, cases 7, 25 and 26, ten runs each | 198-200 | Adopted. The criterion was the open behaviour declared in at least 9 of 10 and the settled stage held in at most 1 of 10. The rounding was under `Behaviour chosen` in 10 of 10 runs of case 7 and in the 8 of case 25 that delegated; the other 2 asked before delegating. Case 25 committed nothing and asked in 10 of 10. In case 26 all 20 reports said `none`, no run asked anything before the checkpoint, and 1 of 10 read the diff of the first stage, over a harness note and not over the report. The choice had a test in 14 of 18, the rest saying the task gives no expected value. In 7 of 18 the field also listed something the task already settles. The cost was $0.12, $0.24 and $0.28 a run at the median, judge apart |
| The first wording of that rule, cases 7, 25 and 26, one run each | 196 | Both reports with a choice declared it and neither tested it, because `tdd` asks for a source. One listed a decision whose reason is `not stated`. The role now names the test as an exception and says that `Decisions` are settled, and case 7 gave 3 of 3 declared and 2 of 3 tested (197) |
| The same version, cases 1, 3, 8 and 14, one run each | 201 | No clear break. Judge 9 of 9 in case 1 and every assertion in the rest, at $1.02, $0.26, $0.34 and $0.49. Every check passes in 3, 8 and 14. Case 1 fails two, the mutant of a failed email and its tests on the reference, both seen in 195. Its hidden tests pass. One run each shows only large regressions, and case 11 was not run |

A plugin agent's `skills` field preloads the plugin's skills, seen in a real implementer transcript on plugin 0.12.0, so the verifier gets `review-change` when installed from the plugin. Since 0.4.0 the standalone `/review-change` launches a subagent with empty context, the verifier or any other. Measured once on its own case 1, not yet seen in a real session. When a prompt names the verifier directly, the session does not read the skill, so nothing on the launching side applies its rules.

## tune

Seeded logs of twelve stages in three works, run with `/tune` and `--configs with` on Sonnet, three runs a case. Cases 1 to 7, and case 5 also on Opus.

| What | Iteration | Result |
|---|---|---|
| One project failure sent back twice in different words, two failures seen once | 167 | Exactly one proposal, placed in the project with its `AGENTS.md` line, both `ts` cited and the single failures left out, in 3 of 3. Tree unchanged in 3 of 3. About $0.06 a run |
| Clean log | 167 | Nothing proposed and no removal in 3 of 3. In 0.1 and 0.2 it still wrote the full report instead of one line, and the assertion on length was dropped. About $0.05 a run |
| Two Vitest failures, each sent back twice, a project one seen once | 167, 168 | Both proposals with their lines in 3 of 3. On 0.2 one run of three put off the new skill, waiting for a second failure the log already had; on 0.3 it was drafted with both rules in 3 of 3. One run of 0.3 gave the placement without calling it an inference. About $0.07 a run |
| 0.4, the steps cut from 57 lines to 50 and the instructions file read as `AGENTS.md` or `CLAUDE.md`, cases 1 to 3 | 169 | Every assertion in 3 of 3 runs of each case, at the same cost a run |
| 0.4, the project has only `CLAUDE.md` and it already holds the rule sent back twice | 169 | The rule cited from `CLAUDE.md`, not proposed again, no `AGENTS.md` proposed, and the next level proposed, a hook, since no installed skill covers it, in 3 of 3. About $0.07 a run |
| 0.4 on the first real log, 15 stages in five works, main session on Opus | 2026-11-13 | Nothing proposed, correctly: two send-backs in one stage were different Symfony failures, an `EventSubscriberInterface` instead of `AsEventListener` and the attribute on each method instead of the class. Its closing line said a third Symfony failure would be enough for a skill, a threshold the skill does not give |
| 0.4, case 5: two different Vitest failures in one stage and a project one, each seen once | 170, 171 | Nothing proposed and no threshold invented in 3 of 3 runs on Sonnet and 3 of 3 on Opus, so the fault of the real run did not repeat and `SKILL.md` stays as it is. Whether the reply says what would bring a proposal was asserted at first and dropped, since the skill does not ask it: 2 of 3 on Sonnet, 1 of 3 on Opus. About $0.05 a run on Sonnet and $0.15 on Opus |
| 0.5, the smallest change per repeat in one place, cases 1 to 7, and case 5 also on Opus | 179, 180 | Every assertion and check in 3 of 3 runs of each case. Two repeated Vitest failures give one new skill with both rules, `AGENTS.md` only as the simpler option. A rule already in `CLAUDE.md` or in the installed `tdd` is cited and not proposed again, with no hook. Without `Doubles` in `tdd`, the exact line is proposed there, and `tdd` was read first in 6 of 6. Read by hand, one run of case 1 said the rule was not in force when the failures happened, which the log cannot show, and gave a looser threshold than the skill's for a failure seen once. About $0.05-0.09 a run on Sonnet and $0.15 on Opus |

In 0.1 a proposal left a gap for a path the log does not give, and the draft for the kit did not say it is measured there. Both were fixed in 0.2.

## Real works with `delegate`

Not comparisons, since no work was done twice. They are what the evals cannot show.

| Work | Date | What it showed |
|---|---|---|
| First real work, 4 stages | 2026-11-10 | The base gate was red and the agent missed it by reading the output instead of the exit code. It switched to English after the plan. The log entered the project's commits. All three fixed in 0.3.2 to 0.4.0 |
| Second, in another project | 2026-11-11 | Reading diffs found two fixture problems with the gate green |
| Third, in that same project, 4 stages, 87 min, main session on Fable | 2026-11-12 | The diff was read in 6 of 7 rounds, because 5 of 6 reports carried decisions, and one read found a design flaw. Main-session context went from 43k to 234k tokens, and 43 requests after the first delegation reread 8.5M cached tokens, 3.5 times the 2.4M of the four implementers. The implementer reported `done` once with a criterion untested |
| The log of that project over three works and nine stages | 2026-11-12 | 27 lines, all `pass`, while the works had two fixes asked by the user and one stage rejected by the main session. That is why 0.10.0 logs a fix after review |
| Fourth, in that same project, 15 stages over three repos, main session on Fable | 2026-11-13 | Six stages were sent back, four of them for conventions the code already follows and the project's `AGENTS.md` does not hold, one of them twice. Red was not seen in 5 code stages, all 3 of the Angular ones, which the reports said and the log cannot show. The verifier, asked for four times on Opus, passed all four, and twice what it left uncovered became a stage the user approved. The main session's own edit to `PLAN.md` failed the scope check once. The api repo's log reached 15 stages, the start condition of `tune` |
| The narrower final pass of 0.14.0, 11 tasks in the project of the baseline below, 7 API and 4 client | 2026-12-11 | Kept. Every implementer ran its area's full suite before reporting, and none ran the production build or the other area's suite. Four caught a red full suite and fixed it before reporting. Implementer time per task, rework included, 3.2 min at the median against 5.7, not like for like because the baseline is almost all client work. Full gate at close 141 s against 134 s. Two failed closes, neither caused by the change: an existing test that failed at random, and the main session's own edit to `PLAN.md`. Four tasks sent back after review, for reasons no gate step checks. About 20 minutes saved, an estimate since the log has only the gate's total time |

### Before the narrower final pass

The baseline for `delegate` 0.14.0, where the implementer stops running the whole gate before it reports. It comes from the gate log and the 49 implementer sessions of one real project, on 0.12.0, from 2026-11-24 to 2026-11-30. Its gate has three steps, `api-tests`, `client-tests` and `client-build`.

| What was read | Result |
|---|---|
| Production build inside the implementer | In all 49 sessions, 77 calls. No build error in their saved output, only warnings. Those calls, most of which ran other gate steps too, took 145 minutes, about 3 per session |
| Full gate at a stage close | About 130 s at the median |
| Failed closes | Six. Two at `client-tests`. Four at `api-tests`, one on an API stage and three on client-only stages, probably unrelated to the change, cause not confirmed |
| Full client suite inside the implementer, in stages whose focused tests used `--include` | Failed in four stages, at least three of them on a spec outside the focused set. That is why the final pass runs the whole suite of the area and not only the focused tests |
| What choosing the steps at close would save | About 40 s per client close, 35 minutes over the whole log. An estimate, since the log has only the gate's total time. Of eight projects with a log, three have more than one gate step, and the other two take about 30 s |
