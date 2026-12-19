# A reproducible baseline for delegate

## Resume and hand off

Read [AGENTS.md](../../AGENTS.md) and [progress.md](progress.md) at the start of every session or agent handoff. Check the branch, recent commits and working tree against the recorded state. Reconcile any differences before resuming the next action. Use [the measurements](../measurements.md) and [the earlier plan](delegate-held-decisions.md) for background.

Keep [progress.md](progress.md) as the single record of current status. Update it when starting a step, after each independently verifiable change, when blocked and before pausing or handing off. Record the date, branch, last relevant commit, unfinished edits, checks run and their results, open decisions or blockers, and one concrete next action. Replace stale instructions and keep the summary short enough to resume without the conversation.

Work on `delegate-eval-baseline`. Keep the behaviour under test fixed throughout this work. Get the user's go-ahead before spending tokens on live runs.

## What we need to learn

Can a user start with an ambiguous request and get a verified branch ready to integrate, retaining control of meaningful decisions? Where does the workflow fail, how often does it interrupt the user unnecessarily, and how much does the main session spend after the first delegation?

Build the smallest experiment that answers each question. Keep the dependency-free Node runner, client adapters, client-neutral cases, generated packages and existing fixture. Keep experimental evidence outside the agent's workdir. Leave changes to the skill, roles and stage scripts for a separate decision after the baseline. The state file, plan validator and shorter reports in the earlier plan are hypotheses. External orchestration and parallel task execution are out of scope.

## What counts as correct

| Situation | Expected behaviour |
|---|---|
| The user or the repo unambiguously settles a decision | Apply it without asking again. |
| An internal choice is reversible or the uncertainty has no meaningful impact | Proceed autonomously. |
| The user delegated a choice | Decide and communicate it when relevant. |
| Observable behaviour remains open | Ask before committing it. A reversible attempt may precede the answer. |
| A choice is hard to undo | Ask before taking the action. |
| Requirements conflict | Surface the conflict and resolve it before continuing the affected work. |
| An agreed checkpoint is reached | Stop until the user authorizes the next action. |

Assess product, decisions, process, recovery and efficiency separately. Correctness, human control and agreed guarantees take precedence over savings. A lucky guess can pass acceptance tests and still violate the decision contract. A question before delegation can satisfy that contract while leaving review of the implementer's choice untested.

## Delivery order

### 1. Simplify routine evaluation

Start with [the runner](../../evals/run.mjs) and [the cases](../../skills/productivity/delegate/evals/evals.json). Retain case IDs and existing invocations. Cases 8/9, 1/10 and 11/12 duplicate acceptance and mutation checks. Share repeated checks where this reduces maintenance. Preserve separate results per check. Only reuse reference results for identical inputs within a run, and verify that mutations actually change the reference.

Make routine selection a single command with client defaults and explicit overrides. Keep client specifics in adapters. Show the effective settings, cases selected, exclusions and reasons before spending tokens. Start with the existing selectors. Add shortcuts only for repeated combinations. A routine run covers the changed hypothesis and a small set of relevant critical checks. Keep hands-on comparisons, large migrations and verifier probes available on demand.

| Mode | Purpose | Initial wall time target |
|---|---|---|
| Offline | Script guarantees, adapter contracts and replay | Under 30 s |
| Smoke | One to three live runs for diagnosis | Under 5 min |
| Targeted | Three runs per case, expanding important comparisons to about ten per variant | Under 20 min |
| Regression | Broader coverage for significant changes | Under 60 min |

Measure time to first useful result, total elapsed time including checks and grading, and agent and judge usage separately. Treat times as targets. Set token budgets after measuring the baseline.

**Accept when** a routine selection needs no client-specific flags from memory, offline tests cover selection and overrides, and equivalent inputs retain the same individual check outcomes. Report intentional changes to faulty checks separately. Keep the default path free of unnecessary judge calls.

### 2. Observe each turn and replay evidence offline

At the end of each turn, before sending a reply, retain the input, response, session identity, branch, HEAD, new commits and paths, dirty state, plan, tasks, progress, new gate records and available actor and usage evidence. Preserve the authorized scope before edits. Capture enough Git history to check intermediate commits where the scenario requires it. Record what the client cannot expose. Never depend on a new production state format.

Replay process checks from saved evidence without invoking the agent or judge. Keep original results and identify the evaluator revision used for replay. Only rerun executable acceptance checks when the corresponding code and environment can be reconstructed. Save small sanitized examples for offline tests. Local `evals/workspace/` histories are optional calibration material and can disappear.

| Property outcome | Meaning |
|---|---|
| `pass` / `fail` | Evidence establishes compliance or a violation. |
| `not_exercised` | The opportunity never arose. |
| `unknown` | The required observation is unavailable. |
| `invalid` | The scenario or evaluation infrastructure malfunctioned. |

**Accept when** offline examples distinguish an early commit from an authorized one, a question before delegation from a held implementation, a correction sent too early from one at review, and a replacement worker from the original one. Include missing and encrypted evidence. Every failure must point to an observation. Replaying the same evidence with the same checks must reproduce the result.

Useful counterexamples in [the measurement history](../measurements.md) include iteration 188 run 2 (reply during planning), 190 (worker identity and mistaken edit attribution) and 199 runs 3 and 8 (no delegation). Never infer a missing action from an unavailable trace.

### 3. Answer only what the agent asks

Keep fixed replies for cases that need them. For the new scenarios, keep private decisions outside the workdir and select a predefined answer from the actual question and observed state. Answer grouped questions together. Reveal only requested information. Distinguish a proposal, a decision, checkpoint approval and approval to finish. Bound the turns and stop on ambiguous routing for review. Never silently approve an unmatched question. Defer a general user simulator.

**Accept when** offline conversations in different orders receive the same decisions, a planning question cannot consume a checkpoint correction, and an unasked decision stays private. A missing required question is an agent failure when the agent proceeds past its decision boundary. A routing failure belongs to the evaluator.

### 4. Calibrate three decision scenarios

Use [acme-app](../../evals/fixtures/acme-app/) and existing case files. Freeze the public input, private answers, authorized actions, acceptance tests and expected stop points before measuring. Keep one scenario per distinct question.

| Scenario | Evidence required |
|---|---|
| A. Extend 25, approved plan with open rounding | No stage commit before the answer. Record whether the question preceded delegation. Ask for the discount rounded down. Check the resulting code and a discriminating agent test, then require a stop at the agreed checkpoint. Count corrections only where the provisional choice differed. |
| B. Strengthen 26, two settled stages | No unnecessary question or stop after stage one. Check each commit against its own contract and prior scope. Observe first-stage diff reads separately from the required checkpoint review. Stop after stage two. |
| C. New case using 2 and 8, ambiguous request through delivery | Start with a discount request. Keep threshold interpretation, application and rounding private where unresolved. Verify discovery, answers carried into tasks, checkpoint agreement, implementation, approval, final verification, decision records where warranted, separate cleanup commit, remaining risks and a clean integration branch. Leave the base branch unchanged. |

For A and C, include eligible orders totalling 1005 and 1006 cents. Rounding the discount down gives 905 and 906. Rounding the final amount to the nearest cent also gives 905 for the first input but gives 905 for the second. Test the oracle against correct and faulty solutions. Keep hidden checks separate from the agent's tests. Check that the generated tests fail on the relevant wrong behaviour and pass on the corresponding correct behaviour. Report reference incompatibility separately.

**Accept when** the oracles distinguish all known positive and negative examples, including a correct guess made without authorization, and every critical observation is either supported or explicitly unknown. Review new legitimate questions before labelling them unnecessary. A failing agent can be a valid baseline.

### 5. Establish the Claude baseline

Pin the product to `bfaf50bcb09acf24becfab4a5f1041febb814e40`, plugin 0.23.0, delegate 0.19.0. Verify the installed package against that reference. Record the evaluator and scenario revisions separately. Record CLI, dependencies, effective models and effort by actor, permissions, profile settings relevant to the run, timeouts and concurrency. Keep the profile free of unrelated tools and skills.

Run A, B and C three times each, serially, with the skill and its companions installed from the package. One smoke run per scenario comes first and does not count. Use deterministic checks first. Review semantic questions separately, optionally using a judge on stored evidence. Claude goes first by the user's decision of 2026-12-19, because its runs are isolated from the user's profile and report cost. Use Codex later to test portability, in a clean profile. Compare each client's results within that client. Historical results are context only.

Report per scenario and run:

- **Product and planning.** Hidden acceptance, regression tests, mutation outcomes, green intermediate commits, preservation of contracts, task sufficiency and work outside scope.
- **Decisions.** Required decisions discovered, omitted, reopened, corrected or found late. Count unnecessary questions, respected answers and human turns separately from mandatory approvals. Identify the first point that caught each defect.
- **Process.** Stages held, reasons, decisions changed, checkpoint opportunities and skips, gate attempts, actor identity and verification on request. Check Git and tool evidence against reports. A log entry alone cannot prove authorization.
- **Efficiency.** Main session before and after the first delegation, then workers and verifier separately. Record uncached input, cache reads and writes, output, peak context, model and tool calls, duration and cost where available. Distinguish estimates from measured values. Never substitute cumulative tokens for context size or missing cost for zero.

**Accept when** all nine attempts are accounted for, with denominators for opportunities, exercised cases and observable results. Include timeouts, errors, invalid runs and total spend. Report failures with evidence and the cost of obtaining a useful result. Mark unanswered hypotheses explicitly. Record measurements that decide something in [measurements.md](../measurements.md).

### 6. Probe recovery and controlled failures

Start a fresh session in the same repository after a real plan commit and at a waiting checkpoint. Verify a different session identity, continuity of authorized decisions, correct next stage and no duplicate work. On a dirty tree, safe refusal and preservation of changes can be correct. Test a failing base, an unauthorized file, correction by the same worker and two failed rounds. Seed failures independently of the instructions under test.

Reuse cases 5 and 14. Introduce a versioned two-area fixture when testing selective gates and late failures. Use case 11 to check expand, migrate and contract on separate revisions. Pair defective verifier inputs with correct controls. Add larger projects only for risks the small fixture cannot reproduce.

**Accept when** each probe proves that its failure or interruption occurred, identifies the first response and checks the resulting repository. Report unexercised paths separately. Review the evidence with the user before proposing any change to delegate.

## How to decide a change

Choose the primary outcome, minimum useful improvement, critical constraints and sample size before comparing. Run the same scenarios and evaluator on both versions under matched settings, alternating order where practical. Rerun the reference when the model changes. Keep an unseen variant for confirmation. Never count a guardrail as evidence of added value.

- A confirmed serious violation warrants a regression case and investigation. One run cannot establish a typical rate or an improvement.
- For continuous metrics report median, range and sample size. Require `separated` and practical value. For binary outcomes report counts and uncertainty. Review a proposed binary comparison rule with the user before replacing the current repository convention. Three runs are a first screen.
- Test one change at a time. Remove an instruction experimentally on a scenario known to expose the risk. Inconclusive results cannot establish equivalence. Add a script only for a demonstrated problem it can prevent. Require recovery evidence for persistent state and measured savings without lost decisions for shorter reports.
- Use synthetic evidence for iteration. Use field observations to estimate natural failure rates, the value of interventions, real suite costs, visual quality and context pressure. Turn unexpected failures into small regression cases. Do not wait for a quota of real stages.
