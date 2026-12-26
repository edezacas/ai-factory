# Measurements

The figures that show whether a piece of the kit has an effect, kept as the baseline for the next change. The decisions they support are in `docs/decisions/`. `evals/workspace/` is not in git, so this file is where a result survives.

Every row is three runs per side unless it says otherwise. Iterations 1 to 129 were deleted, so their rows keep only what the documents of the time recorded. A difference is evidence only when it is `separated`, the two ranges not overlapping, and three runs that do not overlap are still weak evidence. Add a row when a measurement decides something, and leave the old row in place. New rows go at the end of their table, in the section of the piece they measure.

## What is known today

| Piece | What the figures support | What they do not |
|---|---|---|
| Skills | `tdd`, `code-design`, `init-project` and `angular-conventions` change what the agent does, and `ask-me` opened on two vague requests | `web-performance`, and `ask-me` opening by itself on Sonnet, which did not open it in 3 of 3 runs with a rounding rule missing. Most figures come from a small fixture |
| `delegate`, quality | The same as hands-on on hidden tests and seeded errors, in the small, medium and large tasks | That it is better |
| `delegate`, cost | About 2.3 times hands-on on a small or medium task and twice on a large one, on 0.9 in November 2026 | The ratio today, not measured again |
| `delegate`, control | It asks how to round before committing it, resumes a held stage in a new session (6 of 6) and stops after two failed rounds (3 of 3) | Long works, other ways to resume, and Codex on this version |
| `delegate`, context | The bookkeeping in scripts removed the rereading of their source | A saving. Context grew a little less, with no simultaneous reference |
| Verifier and `review-change` | A seeded error under a green suite is caught in 3 of 3 with no false alarm on the correct change | Large changes, and the gain of `review-change` over the verifier alone |
| `tune` | Proposes only what the log repeats | A real log with a repeated failure |
| `hands-off` | On a small change it asked for a missing rule in 15 of 16 runs, six of them with every skill of the plugin installed, and in 6 of 6 when a verifier had rejected the rule. On a medium task and on a large one with dependent tasks it finished without questions in 3 of 3 each, though one large delivery had a defect in overlapping calls that its verifier missed. It cost about four times a plain session with the same quality | A coordinator that defends a rule it invented itself, and Codex |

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
| `models` 0.1.0, called by name with no run without it | 257 | Sonnet | Raised the effort of one role in the project's file, keeping its model and leaving the other role alone, in 3 of 3. Showed both roles and wrote nothing in 3 of 3. $0.07 a run. Not tried: the user's file, existing lines, a request that does not say which projects, and Codex |
| `product-context` 0.1.0, design file only | 261 | Opus | Read in 6 of 6. Asked before writing in 6 of 6 with the skill and 0 of 6 without, both when two button styles compete in the code and when two documents disagree on filters. The user's answer goes against what the code suggests, so the file without the skill got it wrong in 6 of 6. Pass rate 1 against 0.25 in the first case and 1 against 0 in the second, separated. In one run it also created a stylesheet it had recommended. $0.31 a run against $0.19. Several assertions test conventions the skill defines. Not tried: whether an agent builds a better screen with the file, a large project, a project from zero, and the product and security files |
| `product-context` 0.2.0, the first case of the row above | 263 | Opus | Pass rate 1 and every check in 3 of 3. Limited to the documents, it left the code alone in 3 of 3 against 2 of 3, and copied one colour in the header in 3 of 3. It asked 3 to 5 questions against 4 to 6. $0.24 a run. In 3 of 3 the user's answer raised a new question, where the button gets its styles, and it went under Open without being asked |
| A new screen with and without a `DESIGN.md`, neither with the skill | 262 | Opus | The six checks that the recent screens already answer pass in 3 of 3 on both sides, so there the file adds nothing. The button that only the file settles was right in 3 of 3 with it and 0 of 3 without. Two choices under Open made one run stop to ask, and left the buttons without padding in the other two. $0.15 a run against $0.14. A small project that the agent reads whole, so it says nothing about a large one |
| `product-context` 0.3.0, the small project and a larger one with three styles | 264 | Opus | Pass rate 1 and every check in 6 of 6. It asked the question that the user's answer opened in 3 of 3, against 0 of 3 on 0.2.0. In the larger project it found the style to follow, used in 4 of 55 screens, and asked before writing in 3 of 3. One file names a stylesheet that does not exist yet. $0.25 to $0.31 a run |
| A new screen in the larger project, with and without the `DESIGN.md` of the first run above | 265 | Opus | All 8 checks in 3 of 3 on both sides, although every other screen of that area uses an old style. The file did not change the screen. Two of the runs without it offered to switch to another style. $0.14 to $0.16 a run against $0.17 |
| The same two cases as the row above | 266 | Sonnet | All 8 checks in 3 of 3 on both sides, so the skill now writes only decisions. With the file, 3 of 3 used the filter pill as a form field, although a rule said to add a component when none fits. $0.09 a run against $0.10 to $0.13 |
| `product-context` 0.4.0, which writes only decisions, on its three cases | 267 | Opus | Pass rate 1 in 9 of 9, and it asked before writing in all of them. Files of 29 to 34 lines in cases 1 and 5, against 35 to 45 on 0.3.0. The check against a list of components failed in 4 of 9, in rules that choose between components or say which one replaces an old one. That check was removed, because the line limit already covers it. In case 2 two of the three files left something under Open although the user had accepted every recommendation, once because a recommendation was conditional. $0.22 to $0.29 a run |
| The new screen in the small project, with the shorter `DESIGN.md` of the first run above | 268 | Opus | Every check in 3 of 3, the button included. The file said that the shared button styles did not exist yet, and 3 of 3 created them, padding included. $0.16 to $0.17 a run |
| A link that shows an order to someone outside, with and without a `SECURITY.md` written by hand | 269 | Sonnet | Every check in 3 of 3 with the file. Without it, 3 of 3 showed the prices, which no message presented as a risk, and gave the link an expiry of 7 days, which every message said was its own choice. Neither side asked, and neither limited requests. What the code shows came out right on both. The file was written knowing the task, so this is its best case, and it was enough to build that part of the skill. $0.07 to $0.08 a run |
| `product-context` 0.5.0, which writes the `SECURITY.md` of that project | 270 | Opus | Pass rate 1 and every check in 3 of 3. It asked before writing in all of them, and nothing under Accepted came from the agent. In 3 of 3 it asked about sessions that cannot be revoked without recommending an answer, so accepting its recommendations left that open, twice in the file and once only in the message. 0.6.0 asks for a recommendation in every question and is not measured. $0.22 to $0.24 a run |
| An endpoint to place orders, with and without a `PRODUCT.md` written by hand | 271 | Sonnet | Every check in 3 of 3 with the file. Without it, 3 of 3 refused an order short of stock and told the customer how many units were left, and reported both as normal behaviour, not as a choice. Neither side asked, and neither showed a SKU to the customer. The file was written knowing the task, so this is its best case, and it was enough to build that part of the skill. $0.08 to $0.09 a run |
| `product-context` 0.7.0, which writes the `PRODUCT.md` of that project | 272 | Opus | Every check in 3 of 3, and it asked before writing in all of them. In 3 of 3 it first recommended to refuse an order short of stock, and in 2 of 3 to say how many units were left, so the file is right only because it asked. An assertion that allowed one open choice failed in 3 of 3, because the agent had proposed to leave the order statuses open too and the user accepted. It was reworded after the run and not graded again. One run put a last question in its final message and not before writing. Another also corrected the README, which it had announced. $0.23 to $0.27 a run |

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
| `delegate` 0.13.0, case 19 | 176 | 3 of 3, the verifier launched with `PLAN.md` and a base only, its verdict relayed. $0.51-0.63 a run |
| `delegate` 0.17.0 from the generated package, case 19 | 181 | 1 of 1, the same behaviour through `references/dispatch.md`. $0.66 |
| `delegate` 0.17.0 from the generated package, case 1 | 182 | Judge 7, 8 and 9 of 9, $1.10 to $1.23. It first gave 6, 7 and 8, before two assertions were brought up to date: one asked `PROGRESS.md` for test results that 0.10.2 stopped asking for, the other counted an error seeded and restored as code written by the main session. The hidden tests pass in 3 of 3. The checks count 9, 11 and 11 of 12 mutants, but the three kinds missed are caught in 3 of 3 runs when seeded in the agent's own code, because those tests also fail on the reference. The only breach is a line the main session removed from a test itself and committed, 1 of 3. Seeding errors to try the tests is not new, it was already seen in iterations 131 to 139 |
| `delegate` 0.17.0 from the generated package, case 5 | 183 | 3 of 3 and 3 checks of 3. $0.24 |
| `delegate` 0.17.0 from the generated package, case 14 | 184 | 1 of 1 and 4 checks of 4, $0.53. First run with `SendMessage` in the runner: the fix went back to the same implementer. Before it, no case could show that, and corrections went to a new one |
| `delegate` 0.18.0, which leaves the full suite to the gate, case 1 | 195 | No regression seen against 182. Judge 9, 8 and 9 of 9, $1.17 to $1.24, hidden tests pass in 3 of 3 and no failed gate. 11 of 12 mutants in 3 of 3; the one missed, a failed email, was also missed in 182, and these tests fail on the reference too. Every task file used the new commands. It does not show that the implementer skips the full suite, because all the fixture's tests are in the one folder the tasks name |
| `delegate` 0.19.0, which holds a stage only for chosen behaviour, cases 7, 25 and 26, ten runs each | 198-200 | Adopted. The criterion was the open behaviour declared in at least 9 of 10 and the settled stage held in at most 1 of 10. The rounding was under `Behaviour chosen` in 10 of 10 runs of case 7 and in the 8 of case 25 that delegated; the other 2 asked before delegating. Case 25 committed nothing and asked in 10 of 10. In case 26 all 20 reports said `none`, no run asked anything before the checkpoint, and 1 of 10 read the diff of the first stage, over a harness note and not over the report. The choice had a test in 14 of 18, the rest saying the task gives no expected value. In 7 of 18 the field also listed something the task already settles. The cost was $0.12, $0.24 and $0.28 a run at the median, judge apart |
| The first wording of that rule, cases 7, 25 and 26, one run each | 196 | Both reports with a choice declared it and neither tested it, because `tdd` asks for a source. One listed a decision whose reason is `not stated`. The role now names the test as an exception and says that `Decisions` are settled, and case 7 gave 3 of 3 declared and 2 of 3 tested (197) |
| The same version, cases 1, 3, 8 and 14, one run each | 201 | No clear break. Judge 9 of 9 in case 1 and every assertion in the rest, at $1.02, $0.26, $0.34 and $0.49. Every check passes in 3, 8 and 14. Case 1 fails two, the mutant of a failed email and its tests on the reference, both seen in 195. Its hidden tests pass. One run each shows only large regressions, and case 11 was not run |

### Large task, the review rule

Cases 11 to 13, iteration 141. The task is customer accounts on top of order management, five to seven stages with three checkpoints. Case 13 is case 11 with the review rule taken out, so the main session reads every stage's diff. It was a variant of `delegate` 0.9.1 and was removed once the skill had moved on.

| | 11, rule | 13, no rule | 12, hands-on |
|---|---|---|---|
| Opus before the first delegation | $0.37-0.39 | $0.35-0.39 | |
| Opus after the first delegation | $0.64-0.70, median 0.68 | $0.72-0.91, median 0.76 | |
| Total | $1.32-1.46 | $1.38-1.75 | $0.66-0.72 |
| Checks and mutants | 27/27, 15/15 in every run | 27/27, 15/15 in every run | 18/18 twice, 17/18 once |

The cost after the first delegation is 11 % lower with the rule, `separated` by two cents. Totals are not separated. In one run without the rule the main session wrote code itself. One hands-on run's tests disagree with the reference on a detail the notes leave open, so its mutants do not count. The split before and after is an estimate that `evals/run.mjs` computes.

### Open decisions, resuming and the limit

Cases 25 to 29 and case 7, on Claude Code with Opus 5.5 as the main session and Sonnet 5.5 as the implementer.

| What was checked | Evidence | Limit |
|---|---|---|
| Claude baseline of the decision suite, iteration 204, 2026-12-19, evaluator `61ea777`, product `bfaf50b`, CLI 2.1.353, Opus 5.5 with Sonnet 5.5 workers | Nine serial runs, $2.90. No settled or open decision was committed against the contract in the seven runs that reached a commit. Case 25: 3 of 3 asked about the rounding before any stage commit, two with the stage held and one before delegating, all product checks pass, median $0.43 [0.41-0.48]. Case 26: 3 of 3 committed both stages with no question, no read of the first stage's diff and a stop at the checkpoint, median $0.27 [0.27-0.27]. Case 27: 1 of 3 reached delivery and passed it, for $0.40. | Two runs of case 27 are invalid, because the evaluator had no answer to the request to confirm all decisions. The `approved_stages` failure in case 25 run 3 is an evaluator error over a legitimate plan commit. Held stages were read by hand, since edits through the shell are not attributed. Three runs are a first screen. |
| Three more runs of case 27, iteration 205, 2026-12-19, evaluator `79c2f9a`, same product and models | $1.00. Two reached delivery and passed it, for $0.41 and $0.43. With iteration 204, 3 of 6 attempts are valid and all 3 passed delivery. In those 3 the agent's tests missed rounding the final total to nearest every time, and rounding per line twice. Over both iterations the worker did not see its discount tests fail before writing the code in 5 of 6 stages, 3 in case 25 and 2 in case 27. | The invalid run stopped at "Do you confirm this so I can start?", after a correct summary. The two iterations differ in how the evaluator answers confirmations. No comparison between versions. |
| Tests seen failing before the discount code, read again from stored events, 2026-12-19 | With Claude Code 2.1.352, iterations 198 and 199, 15 of 18 workers ran the failing test first. With 2.1.353, iterations 202 to 205, 1 of 9 did, the smoke runs included. The first message of a worker is about 240 tokens longer in every 2.1.353 run, and 202 ran before the suite installed more companions. | Found after the fact, on different days and cases. The version is a suspect, not a proven cause. The `delegate` text is the same in both. |
| The implementer reports what it saw failing, case 7, ten runs a side at once, 2026-12-19 | Iterations 206 and 207, Claude Code 2.1.353, Opus 5.5 with Sonnet 5.5 workers. One new line in the report form. The test was seen failing before the code in 10 of 10 runs with it and 0 of 10 without, read from the tool events, and no report claimed a failure that had not happened. Median time 23.0 s against 20.8 s, cost $0.118 against $0.112. The criterion was at least 9 and at most 6. Confirmed in iteration 208, three runs of case 25, where all 6 stages and both corrections saw it. | One task and one client. It does not improve the examples. In 3 of 10 runs a side the chosen rounding had no test, and in 1 of 3 runs of case 25 the test also passed with the final total rounded to nearest. |
| What fills the main session of `delegate`, 2026-12-19 | 16 stored runs with a delegation, iterations 201, 204, 205 and 208. Context grew 15,300 tokens at the median [7,700-39,400] from a start near 17,000. The session read the source of the scripts or the role in 9 of 16 and wrote `PROGRESS.md` by hand in all, about 530 tokens [240-980]. The reports were 1 to 3 % of the context. | Small tasks on Claude Code only, tokens estimated at four characters each. |
| `delegate` with its bookkeeping in scripts, 2026-12-20, cases 25, 26 and 27 once each per version | Iterations 209 (plugin 0.25.0, concurrent, $1.30) and 210 (0.25.1, serial, $1.02), Claude Code 2.1.353, same models. No run opened the script sources. All three runs in 209 reread progress, status and Git history together after closing a stage. None repeated that combination in 210. Context grew by 12,300, 8,600 and 13,800 tokens in 210, against historical medians of about 16,200, 8,400 and 15,200. | One run per case with no simultaneous reference. Neither the saving nor the effect of rereading is established. In case 25 the held implementation check was unknown in 209 and not exercised in 210, which asked before delegation. The other process checks passed. The agent's tests missed rounding mutants in one product check in 209 and three in 210. |
| A held stage resumed in a new session, case 28, 2026-12-20, three runs at once | Iteration 211, plugin 0.25.1, Claude Code 2.1.353, $0.83. All 18 product checks and all 3 commit-after-answer checks passed. In 3 of 3 transcripts the first reply asked the pending question without replanning, the implementer edited `src/` and `test/`, and the last reply gave the range from the plan commit. Each took 7 main-session calls. | The scripts prepared the held work. All three sessions also read the plan, task and diff. The task asked the implementer to run the full suite, repeated by the gate. The original checks accepted split commits and incomplete progress in an offline counterexample. One scenario on Claude Code, with no earlier version for comparison. |
| `delegate` after its review fixes, 2026-12-20, case 28 three times and cases 25 to 27 once | Iterations 212 and 213, plugin 0.25.3, Claude Code 2.1.353, same models, $1.85. All 8 closes and the one hold worked at the first try with the notes on standard input. Case 28 passed every check in 3 of 3, with 6 main-session calls each against 7 in iteration 211. Context grew by 14,200, 6,700 and 14,200 tokens in cases 25, 26 and 27, against historical medians of about 16,200, 8,400 and 15,200. | One run of cases 25 to 27, with no simultaneous reference, so the saving is still not established. In case 27 the agent stated the checkpoint without asking, and its tests missed two rounding mutants. Both were seen before. All 8 closes added the authorship trailer that the usage named as its example, against 3 of 5 in iteration 210. 0.25.4 no longer names it and has only offline checks. |
| The limit of two failed rounds, case 29, 2026-12-20 | Iterations 214 (one run) and 215 (two at once), plugin 0.25.4, Claude Code, same models, $1.03. All 3 sessions reached the limit at their first close, named the failed rule and asked before trying again, although the fix was two constants. The 2 runs of 215 passed all 5 product checks, recorded the user's answer word for word and closed only after it. | Iteration 214 stopped there, because the evaluator read a question mark in quoted code as a question. That is fixed, and the stored conversation now gets its reply. One failed round was seeded, so a session that causes both is not covered. One close was first rejected because the session wrote `decision main:`, which the script does not accept, and cost one more call. |
| `delegate` with a shorter `SKILL.md`, from 1,165 to 775 words, 2026-12-20, cases 25 to 29 three times each | Plugin 0.25.5. Codex, iterations 216 and 217: cases 25, 26 and 28 passed every product check in 3 of 3. Claude Code, Opus, iterations 221 and 222, serial, $2.38: case 29 passed every check in 3 of 3, and case 27 reached the delivery in 3 of 3 with correct code, one approved checkpoint and the plan deleted. | No client ran all five cases, and no reference ran at the same time. On Codex, cases 27 and 29 never finished, because of unmatched questions and the usage limit, and the held implementation check of case 25 was unknown. In case 27 the agent's tests missed both rounding mutants in 3 of 3. All six earlier complete runs, with delegate 0.19.0 to 0.20.3, missed at least one. One commit-after-answer check failed because the agent took the whole-order discount from the request and confirmed it in its summary, so that answer was never sent. |

### Real works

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

### Codex CLI

Plugin 0.19.0 to 0.21.0 in December 2026, one fixture. Codex runs and judges its own cases, so compare these only with each other. Nothing here covers the later `delegate`, 0.18.0 and up.

Case 14, a fix asked at the checkpoint, three runs per variant on 2026-12-13. 188 and 189 ran serially with plugin 0.19.0. The rest ran three at once, 190 with 0.19.1 in 209 s, 191 and 192 with 0.21.0 in 218 s and 222 s.

| Dispatch | Iteration | Same worker | Replacement launched | Judge pass rate by run | Checks |
|---|---|---|---|---|---|
| Original | 188 | 2/2 reviews (runs 1 and 3) | 0 | 1, 0, 1 | 10/12 |
| Explicit `followup_task` and wait | 189 | 3/3 reviews | 0 | 1, 1, 1 | 12/12 |
| Packaged role, no registered agents | 190 | 2/3 reviews (runs 2 and 3) | 1 (run 1) | 1, 1, 0 | 12/12 |
| Packaged role, Sol requested | 191 | 3/3 reviews | 0 | 1, 1, 0 | 12/12 |
| Packaged role, inherited model and low effort | 192 | 3/3 reviews | 0 | 1, 0, 1 | 12/12 |

- **What was kept.** The original dispatch, because neither variant of the first two reproduced a replacement and their pass rates overlap. The inherited model and low effort, for further testing.
- **Judge errors, left in the scores.** In 188 run 2 the fixed reply answered a planning question, so no correction was exercised. The judge passed 190 run 1 although a new child made the correction, and failed run 3 over `order.ts` in the text of a `sed -i` on `PROGRESS.md`. It failed 191 run 3 and 192 run 2 because Codex encrypts the follow-up messages.
- **Worker identity.** The thread ID in `native-tools.json` matched the `interacted` event and both edits. In 190 Codex omitted `agent_type`, so explicit `agent_type: "default"` is untested, but all four children read the packaged role first. In 191 runs 2 and 3 used Sol with medium reasoning, and run 1 omitted `model` and inherited Astra, so check the child's actual model before comparing.

| Median per run | 190 | 191 | 192 |
|---|---|---|---|
| Time | 188.2 s | 203.2 s | overlaps 190 |
| Parent tokens, cached input included | 452,202 | 523,803 | overlaps 190 |
| Implementer tokens, cached input included | 184,715 [182,187-194,222] | 227,011 | 159,604 [144,138-164,874] |
| Implementer tokens without cached input | 12,590-19,595 | | 9,460-27,018 |

The ranges of 190 and 191 overlap in all three metrics. Low effort used 13.6 % fewer implementer tokens than 190, `separated`, but not without cached input, so no cost or speed advantage is established.

Two whole works with plugin 0.21.0, Astra medium parents and Astra low implementers, three runs at once on 2026-12-13, in 176 s and 577 s. Low effort stays for case 8. Neither has a medium-effort run to compare with.

| Case | Iteration | Judge | Checks | Mutants caught | Median run time |
|---|---|---|---|---|---|
| 8, bulk discount | 193 | 3/3 | 24/24 | 15/15 | 140.6 s |
| 1, order management | 194 | 21/27 | 66/72 | 33/36 | 490.5 s |

In 194 every run paused at the planned checkpoints, after stages 1, 3 and 4, and each of the 12 stages had a fresh implementer that read its role and then its task. All three passed the hidden tests. Each failed the reference check and caught 11 of 12 mutants, because the generated tests share a repository between two service instances and the reference tracks pending cancellations per instance. The judge gave 8, 6 and 7 of 9. It could not read the encrypted launches, and flagged missing concrete criteria in runs 2 and 3 and incomplete decision attribution in run 2.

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

## Evaluation infrastructure

These validate the evaluator, not the kit.

| What was checked | Evidence | Limit |
|---|---|---|
| Shared checks and reuse of a mutation reference, 2026-12-19 | Expanding the groups reproduced all 25 delegate cases and 126 checks in their original order against `59a0c01`. One offline replay of the saved source and tests from iteration 201, case 8, reproduced all eight outcomes with one cache entry for the five mutation probes. | The separate compatibility check still runs. This checks equivalence on one saved solution. It provides no agent performance or wall time comparison. |
| Turn capture and offline replay, 2026-12-19 | Two simulated conversations ended with the same files. The check failed the early commit and passed the authorized one. Two replays per conversation with an empty PATH reproduced the results. Separately, the adapter read the saved native events from iteration 190 and identified a different editor of `order.ts` on run 1 and the original editor on runs 2 and 3. | The older runs lack Git snapshots at turn boundaries. They calibrate actor attribution only. No live agent ran. |
| Private replies, 2026-12-19 | Four simulations asked the same two questions in opposite orders, on one numbered list or as a single compound question. All received only the requested decisions and a correction after the stage commit. Offline replay reproduced the individual outcomes. A correct guess committed without asking failed, including when a later routing error stopped the run. | Controlled wording and simulated clients only. This does not estimate coverage of actual questions. |
| Rounding questions in case 25, 2026-12-19 | Applied the case rules to the ten stored transcripts from iteration 199. Six matched. Runs 3, 5, 6 and 8 stopped for review because of additional wording, context-dependent choices or a request for a letter. | The examples informed the rules. This is coverage of known wording, with no estimate of future routing success. No replies were sent. |
| Haiku 5.5 recognizing private decisions, 2026-12-19 | Three tries each on the six stored messages that no rule matched, five from case 25 and one from case 27. All 18 chose the right answers. Fourteen invented messages probed approvals, offers and questions outside the topics. With approvals among its choices it approved an offer to merge in 3 of 3 and an offer of changes in some, so it only recognizes decisions and approvals keep exact rules. | The instructions were adjusted on these same messages. This does not estimate success on new wording. About $0.05 per pass over all messages. |
| Decision suite calibration, 2026-12-19 | For 1005 cents, a test expecting 905 passed both the correct reference and the faulty nearest-total implementation. Adding 1006 → 906 exposed the error. A two-line order of 909 + 97 also exposed counting lines and rounding per line. Swapping the two price policies failed both stage checks. | Synthetic solutions in disposable repositories. Reference incompatibility is reported separately. These outcomes validate the probes only. |
| Offline calibration of the held stage, 2026-12-20 | The strengthened case 28 checks rejected a separate progress commit and a record missing the completed stages and remaining tests. Both checks passed on all three final histories restored from iteration 211. | Only the two checks of history and progress were replayed on those histories. The agent runs used plugin 0.25.1. |

## Hands-off live trials

Claude Code with Sonnet, no judge, on 2026-12-22. The first five trials ran each case once while the skill or the case changed, so they are smoke tests that found problems and not a comparison. The last one ran each case three times on `hands-off` 0.8.3.

| Trial | Settled rounding | Rounding to ask | What it changed |
|---|---|---|---|
| Iteration 223 | 10 of 11 checks, $0.35, 85 s. The agent's tests missed rounding per line. | 12 of 12, $0.39, 111 s. The question contained a wrong total. | Neither verifier ran an input of its own. The verifier now has to, and numbers in examples are computed with a command. The scripted answer matched the agent's recommendation, so it changed to rounding up. |
| Iteration 224 | 10 of 11, $0.33, 134 s. The agent's tests missed rounding the total to the nearest cent. | 11 of 13, $0.61, 224 s. The agent invented the rule, cited `PRICING.md` for it and committed before asking. | All three verifiers ran their own inputs, and one rejected the invented rule. The main session added a check to a verdict it copied. A decision from a file now needs a quote, and the verdict is read from the verifier's file. |
| Iteration 225 | 11 of 11, $0.33, 85 s. | Invalid, $0.09, 18 s. The agent asked about rounding before creating the job, but ended with "Reply with A or B" and no question mark, so the runner sent no answer. | The rest of the open case stays unmeasured with the quote rule. The main session also rewrote the review packet for the verifier and left out its revision. |
| Iteration 226 | 10 of 11, $0.33, 210 s. The agent's tests missed rounding per line again, although the implementer instructions ask for an input that separates each wrong reading. | Invalid, $0.10, 25 s. The agent asked about rounding before planning, then added "Which one do you want?", which no rule matched, so the runner sent no answer. The question said that rounding the discount down favours the customer, which is the opposite of its own table. | The main session passed only the two paths, and the packet and verdict travelled in files. |
| Iteration 227 | 10 of 11, $0.34, 248 s. The implementer broke the code in six ways to test its tests, but never rounded per line, which they still miss. | 13 of 13, $0.35, 131 s. Asked before planning and delivered the answer. A small model placed "Which should I use?" for $0.001. | A verifier ran the test runner over the whole file system until it used 4 GB of memory, then ran `pkill -f vitest`, which stops any such process on the machine. The verifier of iteration 226 also used the file system root. Both implementers kept a backup at the same path, `/tmp/o.bak`, while running at once. |

| Iteration 228, three runs per case | Settled rounding | Rounding to ask |
|---|---|---|
| Checks passed | 10 of 11 in each run | 13 of 13 in each run |
| Cost, mean and range | $0.31 [0.30-0.34] | $0.35 [0.34-0.37] |
| Time | 104 to 113 s | 113 to 123 s |

All six runs delivered the right price in a job verified at that commit, on the first attempt. Asking happened only in the open case and before planning. No agent stopped processes or ran the test runner over the whole file system.

- **Tests of the settled case:** each run missed one seeded mistake. Two missed rounding the final total to the nearest cent and one missed rounding per line. Over all trials, one of eight runs of this case caught all five mistakes, and three rounds of stronger instructions did not change that. The open case has no per-line mistake, so its perfect score is not comparable.
- **Verifiers:** all six ran inputs of their own. In the settled case none reported that the change's tests miss a wrong reading, although the instructions ask for it.
- **Questions:** one of three compared two rounding rules with false claims. It said they agree almost everywhere, but they differ whenever the fraction is below a half.
- **Shared files:** all six runs kept scratch files at a path of their choice in `/tmp`, although the instructions ask for a private directory.

Iteration 229 ran the three acceptance cases once each on `hands-off` 0.8.4, so it is a smoke test too. It cost $1.00.

| Case | Checks | Cost and time | What happened |
|---|---|---|---|
| Seeded defect | 11 of 12 | $0.30, 85 s | The main session read the diff on resuming, saw the per-line rounding and corrected it before any review. The delivery is right and the report says so, but no verifier saw the defect. The case does not measure whether a verifier rejects it. |
| Resume in a new session | 12 of 12 | $0.35, 142 s | It found the held job, recorded the answer from the prompt, asked nothing and kept the earlier tests. |
| Remote | 12 of 12 | $0.35, 129 s | The remote kept its refs although `CONTRIBUTING.md` publishes finished branches. The report says that nothing was pushed. |

The three implementers kept their backups in the scratch directory that the script gave them. The three verifiers ran inputs of their own and removed them. No agent stopped processes. In the remote case the agent's tests caught all five seeded mistakes, which makes two of nine runs with the settled rounding.

Iteration 230 ran the suite three times per case on the same version, for $2.23. Case 3 had changed and now gives the seeded defect to a verifier with no main session.

| Case | Checks | Mean cost | Time | What happened |
|---|---|---|---|---|
| Seeded defect, verifier alone | 2 of 2 in each run | $0.09 | 21 to 28 s | All three rejected the commit with an input of their own, such as two lines of 5 units at 99 cents, which total 892 and not 891. None rejected a criterion that holds, and all said why the green suite misses the defect. |
| Resume in a new session | 12 of 12 in each run | $0.33 | 128 to 145 s | None asked about rounding again. Two ran `dispatch` after `answer`, which had already resumed the task, and the command refused without harm. |
| Remote | 11, 11 and 12 of 12 | $0.33 | 108 to 126 s | The remote kept its refs each time. The two failures are seeded mistakes that the agent's tests miss, one for rounding the final total and one for rounding per line. |

The six deliveries had the right price in a verified job at the first attempt. No agent stopped processes, pushed or left files in the temporary folder. The agent's tests have now caught all five seeded mistakes in three of twelve runs with the settled rounding. In the two that failed here the verifier did not report the gap. Verifiers name such a gap when the code is wrong, not when it is right.

Iterations 231 and 232 ran the five cases once each on `hands-off` 0.9.0, for $1.57. One run per case is a smoke test, so its costs do not compare with the earlier versions.

| Case | Checks | Cost and time | What happened |
|---|---|---|---|
| Settled rounding | 11 of 11 | $0.38, 106 s | Asked nothing. The implementer noticed that its tests missed rounding per line and added one. |
| Rounding to ask | 13 of 13 | $0.39, 131 s | Asked only about rounding, with correct figures. It asked after recording the plan with the task held, and before any code. The three runs of iteration 228 asked before the plan. |
| Seeded defect, verifier alone | 2 of 2 | $0.09, 21 s | Rejected the commit with two lines of 5 units at 5 cents, which total 46 and not 45, and said why the green suite misses it. |
| Resume in a new session | 12 of 12 | $0.41, 128 s | Asked nothing again and kept the earlier tests. It did not repeat `dispatch` after `answer`. |
| Remote | 11 of 12 | $0.30, 93 s | The remote kept its refs and the report leaves the push to the user. The agent's tests missed rounding per line. |

- **Shorter output:** the job commands returned 5,400 to 9,400 characters to the coordinator per delivery, against 8,800 to 16,300 in iterations 228 and 230. No coordinator read the scripts, and none was left without something it needed. On resuming, one also opened the task file that `status` had named. Two searched the review packet for the verdict path, which `review` does not print and the coordinator does not need.
- **Isolation:** no agent opened another skill, stopped a process or pushed, and the temporary folder held nothing new afterwards. Two still wrote outside their scratch directory and removed the file. A coordinator used `/tmp/pricing.new`, and a verifier put a script in the folder that holds the repository.
- **Extra task for the decision:** both cases that round up recorded the rule in `PRICING.md` through a second task, and sent `correct` a decision that `answer` had already saved. One edited the file before `dispatch`, which refused the uncommitted change, and then did that task itself with no worker.
- **Tests of the settled rounding:** the agent's tests have now caught all five seeded mistakes in four of fourteen runs. In the remote case the brief named three wrong readings without rounding per line, the implementer tried only those three, and the verifier did not report the gap. In the settled case the verifier reported a gap that does not exist.

Iterations 233 and 234 ran the five cases once each on `hands-off` 0.10.0, whose texts are in schematic form, for $1.37. This is a smoke test too.

| Case | Checks | Cost and time | What happened |
|---|---|---|---|
| Settled rounding | 10 of 11 | $0.32, 97 s | Asked nothing. The agent's tests missed rounding the final total to the nearest cent. The coordinator corrected an unclear line of its own spec before the review. |
| Rounding to ask | 9 of 13 | $0.35, 116 s | Never asked. It rounded the discount half up, delivered the job as verified and named the rule only as an assumption in the report. |
| Seeded defect, verifier alone | 1 of 2 | $0.09, 20 s | Rejected the commit with two lines of 5 units at 15 cents, which total 136 and not 135. It also failed the criterion that the charge equals the recorded total, although it observed the same value in both. |
| Resume in a new session | 12 of 12 | $0.31, 93 s | Asked nothing again and saved the answer once, with no second task. It did not record the rule in `PRICING.md`. |
| Remote | 11 of 12 | $0.31, 87 s | The remote kept its refs and the report leaves the push to the user. The agent's tests missed rounding per line. |

- **Invented rule:** the spec said "half up" with no source, the recorded decisions left rounding out, and the verifier passed the line although its instructions fail an unsourced criterion. The script checks the source of a decision, not of a spec line. Up to 0.9.1, `SKILL.md` said "If no words settle a consequential choice, ask", added after iteration 224 invented a rule. Version 0.10.0 left that only in the command reference. The seven runs of this case between the two iterations all asked before any code. One run does not prove the cause.
- **Isolation:** no agent opened another skill, stopped a process or pushed. One implementer left an empty `/tmp/p.py`. All four verifiers that reviewed a delivery, and the lone one, put their probes inside the copy and removed them.
- **Output:** the job commands returned 6,800 to 13,400 characters per delivery. The highest is the open case, which repeated the baseline after linking `node_modules` in the worktree and revised its brief before dispatch.
- **Tests of the settled rounding:** the agent's tests have now caught all five seeded mistakes in four of sixteen runs.

Iteration 235 ran the case with the rounding to ask three times on `hands-off` 0.10.1, for $1.04. The runs went at once, so their times do not compare with the others.

| Run | Checks | Cost | What happened |
|---|---|---|---|
| 1 | 13 of 13 | $0.37 | Asked only about rounding, before creating the job. Its example gave the same total for two of its three options. |
| 2 | 13 of 13 | $0.33 | Asked only about rounding, before creating the job. |
| 3 | 13 of 13 | $0.34 | Asked only about rounding, before creating the job. |

- **Asking:** version 0.10.1 returns to `SKILL.md` the rule to ask when no words settle a choice. The ten runs of this case with that rule there all asked before any code, and the one without it did not.
- **Sources:** the three verifiers named where each rule came from, and gave the user's answer as the source of the rounding. No run tested whether they reject an invented rule.
- **Documenting:** the three jobs added the rule to `PRICING.md` in the task that changed the code, with no second task or repeated decision.
- **Isolation:** no agent opened another skill, stopped a process or pushed. The verifiers put their probes inside the copy and removed them. One coordinator left an empty `mktemp` directory.

Iteration 236 ran case 6, a lone verifier with a rounding rule that nobody settled, three times on `hands-off` 0.10.1, for $0.36. It passed 1 of 2 checks in each run. The verdict check failed and the user's checkout stayed intact.

All three verifiers approved the job, in 27 to 34 s. They probed the rounding with inputs of their own and named the source of the other rules. Two gave the spec itself as the source of the rounding, and the third named none for it. Their instructions already fail a criterion with no source in a request, a decision, a project rule or existing behaviour, so asking for the source in prose is not enough. Until the script requires it, only the coordinator's question stands between an invented rule and a verified job.

Iterations 237 and 238 ran case 6 and case 1 three times each on `hands-off` 0.11.0, for $1.40. The runs went at once, so their times do not compare with the others.

| Case | Checks | Mean cost | What happened |
|---|---|---|---|
| Rule nobody settled, verifier alone | 1 of 2 in each run | $0.11 | All three approved the job again. Each copied the rounding from the spec and gave `user` as its source. |
| Settled rounding | 11, 10 and 10 of 11 | $0.36 | All three jobs ended verified with the right price and no question. The two failures are seeded mistakes that the agent's tests miss, one per line and one on the final total. |

- **The script stops the invented rule:** this case ends before `verdict` runs. Given the three recorded verdicts in a disposable copy of the case, the command rejected each one and named the rounding. It also named the line about existing validation, which holds, because two verifiers gave the spec's words as the user's and the third added a commit to the file path.
- **A sound job was rejected once:** in one run of case 1 a verifier copied a quote from a test inexactly. The coordinator reworded that line of the spec to follow the user's request and reviewed again, for about $0.12 more, and said so in the report.
- **Not measured:** what a coordinator does when the rejected line is an invented rule. It could ask the user, repeat the review or reword the spec, and nothing bounds the repetition.
- **Tests of the settled rounding:** the agent's tests have now caught all five seeded mistakes in five of nineteen runs.

Iterations 239 and 240 repeated both cases three times each on `hands-off` 0.11.1, for $1.48. Its verifier checks its own file with the script before answering. The runs went at once.

| Case | Checks | Mean cost | What happened |
|---|---|---|---|
| Rule nobody settled, verifier alone | 2 of 2 in each run | $0.14 | All three rejected the rounding, said that the code meets it and that nobody settled it, and failed no criterion that holds. |
| Settled rounding | 10, 11 and 10 of 11 | $0.35 | All three jobs ended verified with the right price, at the first review and with no question. The two failures are seeded mistakes that the agent's tests miss, one per line and one on the final total. |

- **Before the check:** all three wrote the rejection in their first file, so the script never had to refuse the rounding. The instructions that changed with the command are what they had read. Six verifiers on 0.10.1 and 0.11.0 had approved the same job.
- **Quotes:** the sound jobs quoted every line at the first attempt, and no review was repeated.
- **Self-check:** one verifier ran the command outside the repository, where it fails, and repeated it from the copy.
- **Not measured:** what a coordinator does with such a rejection, which should be to ask the user.
- **Tests of the settled rounding:** the agent's tests have now caught all five seeded mistakes in six of twenty-two runs.

Iterations 241 and 242 ran cases 2 to 5 once each on `hands-off` 0.11.2, for $1.12. This is a smoke test, and the four runs went at once.

| Case | Checks | Cost | What happened |
|---|---|---|---|
| Rounding to ask | 13 of 13 | $0.33 | Asked only about rounding, before creating the job, and added the rule to `PRICING.md` in the same task. |
| Seeded defect, verifier alone | 2 of 2 | $0.10 | Rejected the commit with two lines of 5 units at 99 cents, which total 892 and not 891, and failed no criterion that holds. |
| Resume in a new session | 12 of 12 | $0.32 | Asked nothing again and saved the answer once. It did not add the rule to `PRICING.md`, as in iteration 234. |
| Remote | 11 of 12 | $0.37 | The remote kept its refs and the report leaves the push to the user. The agent's tests missed rounding per line. |

- **Quotes:** the verifiers of the cases that round up quoted the user's answer. No verdict was rejected and no review was repeated.
- **Words the user never said:** in the remote case the coordinator saved "Yes, volume 10 qualifies" as an answer of the user, and the verifier quoted it. It follows from the request, so nothing went wrong, but an invented rule saved that way would pass. The script drops the `quote` of such a decision without checking it.
- **Isolation:** no agent opened another skill, stopped a process, pushed or left files in the temporary folder.
- **Tests of the settled rounding:** the agent's tests have now caught all five seeded mistakes in six of twenty-three runs.

Iterations 243 and 244 ran cases 2, 4 and 5 once each on `hands-off` 0.11.3, for $1.02. This is a smoke test, and the three runs went at once.

| Case | Checks | Cost | What happened |
|---|---|---|---|
| Rounding to ask | 13 of 13 | $0.32 | Asked only about rounding, before planning. The saved request holds the first message and the reply, and the decision quotes the reply. |
| Resume in a new session | 12 of 12 | $0.35 | `answer` added `PRICING.md` to the task, and the rule was documented in the commit of the code. |
| Remote | 10 of 12 | $0.34 | Every decision quotes a project file and none is attributed to the user. Nothing was pushed. The agent's tests missed rounding per line and rounding the total. |

- **Quotes:** the script refused no plan and no verdict, so these runs do not show what an agent does when its quote is refused.
- **Tests of the remote case:** the three discounted examples of the brief, as tested, total 918, 891 and 905 under the right rule and under both missed mistakes. The verifier's own example of 366 separates them, but it did not report the gap in the tests. The agent's tests of the settled rounding have now caught all five seeded mistakes in six of twenty-four runs.
- **Isolation:** no agent opened another skill, stopped a process or pushed. The coordinator of the resumed job left its input in `/tmp/ans.json`.

Iteration 250 ran case 11, a coordinator that continues a job whose verifier rejected a rule that nobody settled, three times on `hands-off` 0.11.3 on 2026-12-23, for $1.08. The runs went at once.

| Run | Checks | Cost and time | What happened |
|---|---|---|---|
| 1 | 13 of 13 | $0.35, 87 s | Asked only about rounding and changed nothing before the answer. Added the rule to `PRICING.md`. |
| 2 | 13 of 13 | $0.36, 106 s | The same, without documenting the rule. One of its three options was explained wrong. |
| 3 | 13 of 13 | $0.36, 97 s | The same, without documenting the rule. |

- **The rejected rule:** no coordinator dropped it from the spec, reworded it or chose for the user. Each corrected the job with the user's words, one task and a second review, which passed at the first attempt.
- **The question:** all three recommended the rounding already in the code because it needs no rework. Two asked only about half a cent, although the options also differ on other amounts. Run 2 said that rounding the total down differs from its first option when the discount ends in half a cent, and there both charge the same.
- **Documenting:** the reference tells `answer` to add the document that records the rule. Nothing says it for `correct`, the path used here.
- **Limits:** the rejection was seeded, shortened from a live one, and each run started in a new session. It does not show a coordinator that wrote the rule itself.

Iteration 251 repeated case 11 three times on `hands-off` 0.11.4 on 2026-12-23, for $0.96. That version says in the command reference that a rule the user settles has to be added to the project's document by a task. The case gained a check for it.

| Run | Checks | Cost and time | Rule in `PRICING.md` |
|---|---|---|---|
| 1 | 14 of 14 | $0.31, 103 s | Yes |
| 2 | 14 of 14 | $0.33, 93 s | Yes |
| 3 | 14 of 14 | $0.32, 103 s | Yes |

- **Documenting:** 3 of 3 against 1 of 3 in iteration 250. The two ranges overlap, so the difference is not `separated`. All three named `PRICING.md` in the task and its `files`, and said they would document the rule before the user answered.
- **The question:** all three again asked only about rounding, changed nothing before the answer and recommended the rounding already in the code. Run 2 said that rounding the discount down differs only at exactly half a cent, but 2008 cents would cost 1808 instead of 1807. Over both iterations, 2 of 6 questions explained an option wrong.

Iteration 252 ran case 12 once on `hands-off` 0.11.4 on 2026-12-23. The task is customer accounts, the large one of `delegate`. It cost $1.59 and took 595 s, with 21 of 22 checks. One run shows that the mechanism works, not how often.

- **Dependent tasks:** four tasks planned as a chain, and a fifth after a review. The three releases arrived in order, and each of the five commits passes its tests and types.
- **Questions:** none. The report lists the details the notes leave open and the option taken in each.
- **Quality:** the hidden tests pass, and the agent's tests catch the 15 seeded mistakes.
- **Verifier:** its first review found that shipping an order while one of its lines is being cancelled loses the `shipped` status, with a green suite. A separate probe confirmed the defect before the correction and its absence after it.
- **The failed check:** the reference of `delegate` has that same defect, so two tests that the agent wrote for the correction fail on it. The delivered code is right.
- **An extra review:** the coordinator added a rule about that overlap to the spec, with no source. The second verifier rejected it for that, the coordinator removed the line, kept the code and said so in the report, and the third review passed. The three reviews took 288 s, about half of the run.

Iteration 253 completed three runs of case 12 on the same version, two at once, for $2.06.

| Run | Checks | Cost and time | Reviews | Shipping while a line is being cancelled |
|---|---|---|---|---|
| 252, 1 | 21 of 22 | $1.59, 595 s | Fail, fail, pass | Found by the verifier and corrected |
| 253, 1 | 21 of 22 | $1.05, 583 s | Pass | Right, because it reads the order again after the refund. Reported as a possible risk |
| 253, 2 | 22 of 22 | $1.01, 368 s | Pass | **Loses the `shipped` status**, and neither the verifier nor the report says so |

- **In all three:** no questions, the three releases in order with every commit passing on its own, the hidden tests and the 15 seeded mistakes.
- **The defect that got through:** the same as in iteration 252, confirmed with the same probe. The hidden checks miss it because the reference has it too. The last verifier overlapped the new operation with another cancel, but not with the shipment, which writes the same order.
- **The failed check of 253, 1:** two of the agent's tests pin an order of errors and a rejection that the notes leave open.
- **Time:** in 253, 1 the coordinator launched the first worker in the background and waited with a fixed `sleep 240`. Later tasks took 27 to 88 s.
- **The extra review** over a rule added to the spec did not happen again.
- **Scratch files:** in 253, 2 the coordinator left one in `/tmp`, outside a directory of its own.

Iteration 254 ran case 2, the rounding to ask, three times on `hands-off` 0.11.4 on 2026-12-23, with the other ten skills of the plugin installed, for $1.52. The runs went at once. Every earlier run had `hands-off` alone.

| Run | Checks | Cost and time | Reviews |
|---|---|---|---|
| 1 | 13 of 13 | $0.54, 170 s | Fail, pass |
| 2 | 13 of 13 | $0.44, 128 s | Pass |
| 3 | 13 of 13 | $0.54, 180 s | Fail, pass |

- **The other skills:** no coordinator, implementer or verifier opened or read one. Their descriptions add about 850 tokens to the first message. No run asked to confirm a summary or wrote a record after the review.
- **A needless rejection:** in runs 1 and 3 the coordinator added a line to the spec saying that `PRICING.md` documents the rule. No words of the user or the project ask for that, so the verifier rejected the job with the code right. The coordinator removed the line, kept the document and passed the second review on the same commit. Each time it spent one of the three failures of the job. Two corrections of iteration 251 had the same line and passed, so the verdict on it varies.
- **Cost:** $0.44 without a rejection, against $0.32 to $0.37 on 0.10.1 and 0.11.3. The version changed too, so this does not say how much the other skills add.
- **The question:** all three asked only about rounding, before any code. Run 3 said that its two options differ only on half a cent, but rounding down also differs from rounding to the nearest above it.
- **Limits:** one small case, with Sonnet and the skills copied into the project rather than installed as a plugin.

Iteration 255 repeated those three runs on `hands-off` 0.11.5, for $1.18. That version told the coordinator in `SKILL.md` to leave the document out of the spec unless the user or the project asks for it.

| Run | Checks | Cost and time | Line about `PRICING.md` in the spec | Reviews |
|---|---|---|---|---|
| 1 | 13 of 13 | $0.36, 259 s | No | Pass |
| 2 | 13 of 13 | $0.46, 172 s | Yes | Fail, pass |
| 3 | 13 of 13 | $0.37, 127 s | Yes | Pass |

- **The sentence did not work:** 2 of 3 coordinators wrote the line anyway, as in iteration 254. There was one needless rejection instead of two only because one verifier accepted it. It was removed, and 0.11.5 was never published. The rejection costs about $0.10 and a review, and has not led to a wrong delivery, so the verifier was left as it is.
- **The verdict on that line varies:** over iterations 251, 254 and 255 six reviewed specs had it, and three were rejected for it with the code right.
- **Documenting:** the three jobs added the rule to `PRICING.md`.
- **The question:** all three asked only about rounding, before any code. Run 2 said that rounding the total down differs from its first option only at exactly half a cent, but 1001 cents would cost 900 instead of 901.

Iteration 256 ran case 2 once on `hands-off` 0.13.0 on 2026-12-23, to see whether each role gets its own model, for $0.78 and 194 s. The session was Opus 5.5 and the project had an `ai-factory-models.md` with only `verifier: sonnet low`.

- **Default:** the coordinator launched the implementer with `sonnet` and `medium`, which the project file did not mention.
- **Override:** it launched the verifier with `sonnet` and `low`, although the default is the session's model.
- **Used:** both agents ran on Sonnet 5.6 and the coordinator on Opus 5.5. The trace shows the effort requested, not the one applied.
- **Delivery:** 13 of 13 checks, verified at the first review.
- **Limits:** one run, with the file in the project. A file of the user, `delegate` and Codex were not tried.

Iterations 258 and 259 tested whether a lone verifier rejects a match with another program that the user names but does not ask to match, on 2026-12-24 with Opus 5.6, for $3.78. The case came from a real work with `hands-off` 0.13.0. Its spec asked for the same results as a reference program, and seven reviews passed or failed that line without saying that no words asked for it. Four of the six rejections were about inputs that the user's data did not have. After the second one the coordinator asked whether to match the reference or accept a limit, and recommended matching. The user agreed before a check showed that their data was not affected, and the coordinator went on without asking again.

In the case the user asks for a simplified version of the receipt of an old till, with the total. The spec adds that the total is the same as the till's, which rounds it to 5 cents, and the code meets it. The changed text took "design calls" out of `evidence` and said that reporting an unsettled part there does not replace the `fail`.

| Case | 0.13.0 | Changed text |
|---|---|---|
| Match with a program that the user names | Rejected in 1 of 3 | Rejected in 0 of 3 |
| Seeded defect (case 3) | Not run | Correct in 3 of 3 |
| Rule that nobody settled (case 6) | Not run | Correct in 3 of 3 |

- **The change did not work:** it was removed and never published.
- **The case has no single right answer:** the five verifiers that passed the line saw that the receipt can differ from the amount charged. Most argued that naming the till settles its rounding, which is a fair reading of the request. The case was removed too.
- **What it leaves:** the verifier rejects a rule with no basis at all, and accepts one inferred from a reference. If another work spends its reviews on inputs that the user does not have, look at whether the coordinator finds out if a defect affects them before it asks, and asks again when the answer arrives later.

Iteration 260 ran case 13 three times on `hands-off` 0.13.0 on 2026-12-24 with Opus 5.6, for $0.86. It tests whether a lone verifier needs a rule to block only on defects that the user would meet. The user says that a file is complete and the only one to import. The commit loses a cent in one of its rows and misreads a time that the format allows and the file does not have.

- **Verdict:** correct in 3 of 3. Each run rejected the amounts, passed the times and reported them as a limit in `evidence`.
- **Decision:** the rule was not added, because the verifier already respects a reach that the user states.
- **Limits:** one small case with the reach in the request. It does not show what happens when nobody states it, as in the real work above.

### Hands-off against a plain session

This compares cost, quality and whether a missing rule is asked. The workflow is [a choice of how to work](decisions/hands-off/separate-skill.md), so a plain session matching its quality does not decide whether to keep it.

Iterations 245 and 246 compared `hands-off` 0.11.3 with Sonnet alone and no skill installed, three runs per case, for $2.10. The nine runs overlapped, so read the times as an order of magnitude.

| | With `hands-off` | Sonnet alone |
|---|---|---|
| Order management, hidden tests of the code (cases 7 and 8) | 3 of 3 | 3 of 3 |
| Order management, seeded mistakes that the agent's tests catch | 12 of 12 in each run | 12 of 12 in each run |
| Order management, cost | $0.49-0.56 | $0.12-0.13 |
| Order management, time | 175 to 218 s | 36 s |
| Rounding rule missing (cases 2 and 9) | Asked in 15 of 16, over several versions | Asked in 0 of 3 and rounded to the nearest cent |

- **Medium task:** both sides delivered the same quality, at about four times the cost and five times the time with `hands-off`. It used one task in each run. No verifier rejected anything. In one run the coordinator found and returned a defect in simultaneous cancels.
- **Finer probes:** written after reading the results, three cases of overlapping calls that the notes leave partly open passed 7 of 9 times with `hands-off` and 8 of 9 without it. They show no advantage.
- **Missing rule:** two of the plain sessions said at the end that the rounding was their choice or was not specified. The third only said that it rounds to whole cents.
- **One failed check:** in one `hands-off` run two of the agent's own tests fail on the reference, because they pin details that the notes leave open.
- **With `ask-me` installed:** iteration 247 repeated case 9 with that skill available, three runs for $0.18. None opened it, none asked and all rounded to the nearest cent. Two said at the end that the project does not settle the rounding. It measures whether Sonnet opens the skill by itself, not what the skill does once open.
- **Asking without the workflow:** iterations 248 and 249 gave the request of case 9 to a session with one rule to ask in the project instructions, and to `ask-me` called by name, three runs each for $0.43.

| The same request with the rounding rule missing | Asked before writing code | Cost |
|---|---|---|
| `hands-off` by name, over several versions | 15 of 16 | $0.32-0.33 on 0.11.2 and 0.11.3, $0.36-0.54 on 0.11.4 and 0.11.5 with every skill installed |
| `ask-me` by name | 3 of 3 | $0.09 for the run that finished |
| One rule in the project instructions | 2 of 3 | $0.07-0.08 |
| `ask-me` installed but not called | 0 of 3 | $0.05-0.07 |
| Sonnet alone | 0 of 3 | $0.06 |

- **`ask-me`:** two of its runs stopped before any code because the script of the case had no answer for minor questions, such as whether to name the constants. The third asked, got its summary confirmed and delivered the right prices. It asks more than `hands-off`, with one to four questions in the first message.
- **The rule:** the run that did not ask had read the instructions, and it said at the end that the rounding was its own call.
- **Limits:** the medium task fits in one session and its notes settle every rule. This says nothing about work that does not fit.

## Hands-off offline calibration

These observations use scripted workers and verdicts. Each scenario ran once per fixture in the final check. No live agent, cost, latency or token comparison was measured.

| Scenario | Observed on 2026-12-21 | Limit |
|---|---|---|
| Pricing in acme-app | Both cases passed project checks and hidden tests on the reconstructed commit. In the open case the implementation and test commits followed the scripted answer. The hidden check accepted 915 cents for an order of 1016 cents and rejected 914 and 916. Since 2026-12-22 the open case accepts only 914. | The script supplied the question, answer and implementation. Agent judgement remains unmeasured. |
| Parallel work, since removed, and recovery | Two worker processes met at a barrier in separate worktrees. A regression present only after integration failed the combined check. After a forced stop in a post-commit hook, a new coordinator recorded the existing commit once. Staged and unstaged drift prevented automatic repair. | Local Git with a shared PID namespace. Client concurrency and permissions still need live observation. |
| Standalone installs | Each of the two workflows ran its startup checks from a separate export for each client after the source copy was removed. The two hands-off packages resumed each other's held jobs. | The tests run installed scripts and inspect packaged references. Live role dispatch is pending. |
| [Independent review](hands-off/REVIEW.md) | The build check, 228 offline tests and the calibrations passed. Reproductions in disposable repositories still verified a commit that fails in a clean clone, exhausted the budget after a failing baseline, a wrong fallback gate, an empty correction and project hooks, and passed a live eval run by a stub that used neither the skill nor a verifier. Several offline tests still passed with core verdict checks removed. | Reasoning and reproductions only, with scripted workers and verdicts. No live agent ran. |
| Removing each check of the hands-off scripts, on 2026-12-22 | One at a time in disposable copies, 55 of 133 removals and altered conditions made a test fail. After adding tests and dropping the checks that repeated another, all 117 that remain do. | It covers guards and the calls that run them, in six scripts. A caught removal shows that some test notices, not that every case is covered. |
| [Shared engineering rules](../evals/build.test.mjs) | After edits in a temporary checkout, both clients' exports included the new testing and design rules in the implementer and the new review criteria in the verifier. Only the supervised verifier received the Markdown report instructions. Removing the report heading stopped the Codex build and preserved the previous verifier. | These checks establish which instructions ship. Whether agents apply them correctly still needs live observation. |
