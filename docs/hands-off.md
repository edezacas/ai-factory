# Hands-off

**Experimental and [paused](decisions/hands-off/paused.md).** The packages have offline coverage and live runs on Claude Code only. An [independent review](hands-off/REVIEW.md) lists the defects still open. The human owns the intent and the important decisions. The agent owns the investigation, execution and verification.

Invoke `hands-off` by name with a coding task. A clear request should take one prompt to a verified result. An ambiguous request should cost the user only the decisions that matter. Once answered, work continues without asking the user to confirm a summary, approve a plan, review each stage or request verification.

The [choice of a separate skill](decisions/hands-off/separate-skill.md) keeps `delegate` available for supervised work. This document describes the target behaviour. See the [implementation spec](hands-off/SPEC.md), [review](hands-off/REVIEW.md), [what is left](ideas.md#hands-off) and [session handoff](../PROGRESS.md).

## What the user experiences

> Give orders of 10 or more a 10% discount.

First inspect how the project counts items, calculates money and handles existing orders. Suppose the project already defines volume as units across all lines and places discounts on the order total, but has no rounding rule. That leaves one question.

> **Should we round the discount down to a whole cent?** I recommend that because it keeps the discount within 10%. On an order of €10.16 the customer pays €9.15. Rounding the final total to the nearest cent gives €9.14.

If the existing pricing policy already settles rounding, apply it and cite it. If the threshold and discount basis are also open, ask about them together with concrete alternatives. A prototype can show what each option costs the customer. Only the user or an applicable rule can say which amount is right.

After the answer, deliver the working change, the checks that prove it, the decisions that mattered and any residual risks. For this example, nine units at €1.01 and one at €1.07 should cost **€9.15** under the recommended rule. Rounding each line's discount down gives €9.16. One test can distinguish all three rules. Also cover nine units, exactly ten, more than ten and existing invalid inputs.

## When to involve the user

Apply the same test while planning, implementing, reviewing and recovering. Only the main session asks the user.

| What is open? | Who resolves it? | Evidence or action |
|---|---|---|
| An observable fact, such as which clients read a field | Agent | Inspect callers, contracts, tests, history or documentation. Resolve conflicting sources before relying on them. |
| A technical uncertainty, such as whether an approach meets a performance target | Agent | Run the smallest safe experiment that distinguishes the alternatives. Record the baseline and result. |
| A low-impact choice within scope that is cheap to undo | Agent | Follow project practice. Record material assumptions with their reason and how to check them. |
| A choice that changes the intended outcome, price, permissions, public compatibility, data retention, scope or significant cost | User, unless already settled or explicitly delegated | Show the consequence, a recommendation and the meaningful alternatives. Hold the affected work. |
| An action outside the granted permissions or a required resource the agent cannot access | User or environment | Exhaust safe alternatives, then identify the exact permission or missing resource and what it prevents. |

Group independent questions whose prerequisites are known. Continue unaffected work when safe. Preserve the user's words and the scope of any delegation. Silence, the implementer's preferred option and a passing test written to that option confer no authority. A reversible code edit can still change a business rule.

## From prompt to evidence

### 1. Establish the starting point

Give [each job its own Git worktree](decisions/hands-off/worktree-per-job.md), even for a single task. A job covers the whole request through delivery, including later turns and corrections. Record the repository, job ID, worktree path, local integration branch and exact base commit. Use the requested base or the starting `HEAD`. Create a unique branch and directory outside the user's checkout. Resume a matching job in place after checking its identity against Git.

Leave the user's branch, files and index untouched. If the task depends on uncommitted edits, clarify which changes to include before using them. If a separate worktree cannot be created, report the blocker. Run setup, the baseline and all subsequent work in the job's own environment. Use the project's gate or discover equivalent commands from its documented workflow and CI. Diagnose a failing baseline. [Planning waits until it passes](decisions/hands-off/passing-baseline-before-planning.md), and if the starting commit is broken the job stops and names the failing check.

### 2. Make the goal checkable

Keep the original request and subsequent user decisions separately from the agent's interpretation. Retain only relevant material, keeping secrets out of plans and logs. Derive a short spec with observable criteria, constraints, behaviour to preserve and exclusions. For each criterion state its source, an example that could fail and the check that will distinguish a correct result. Include the user's actual entry point where relevant.

Resolve the riskiest uncertainty first. For a bug, reproduce the failure. For a performance goal, establish a repeatable comparison. For a feature, find a realistic user journey and its observable effects. A small change can have a single task. For larger changes, map each task's prerequisites, allowed paths and checks.

### 3. Implement one task at a time

Run [tasks one after another](decisions/hands-off/one-task-at-a-time.md) in the job worktree. Start a task once its prerequisites have been integrated and its decisions are settled. For example, settle and commit a shared API contract first, then implement the endpoint and its client against it, and run the end-to-end scenario on the result.

- **Keep decisions local to their scope.** A decision found while planning blocks its task and dependents, and the other tasks continue. A decision found in a started task [stops the rest of the job](decisions/hands-off/question-in-started-task-stops-the-job.md) until the answer arrives, since its edits occupy the worktree. Reassess the remaining and completed tasks if an answer changes their contract.
- **Use one writer.** Only the main session updates shared progress and the job branch. Scripts check and commit each task. The implementer edits only the files its task lists.
- **Isolate the job.** Keep ports, test databases and mutable build artifacts apart from the user's checkout and from other jobs.

The main session owns scope and reviews decisions. A fresh implementer gets one self-contained task, writes a failing test where applicable, implements the change and reports the checks, choices and gaps. If a new choice affects the outcome, apply the decision rules above before accepting it. Update affected criteria and tasks when an answer changes the plan.

### 4. Check and commit each task

Check each task's scope and tests before committing its changes to the job branch. Every check runs on top of the tasks already integrated, so it covers the combined change. The commit [skips the project's Git hooks](decisions/hands-off/job-commits-skip-hooks.md), so it holds exactly what passed. Record the task's base and resulting commit. When a check fails, return the task for correction before starting another. Never drop a required task because its worker failed.

Each task documents the durable decisions it applies. Once every required task is integrated, run the full gate on the final candidate. Integration stays on the job's local branch. No automatic push, PR, merge into the user's branch, deployment or changes to shared data.

### 5. Verify the whole request independently

Run the full gate and the verifier in [a fresh copy of the commit](decisions/hands-off/review-in-a-fresh-copy.md) with its dependencies installed from scratch. A file the commit lacks then fails there even if the job worktree has it. Remove the copy after the verdict.

A fresh verifier gets every request in the user's words, the decisions with their sources and the [quoted words](decisions/hands-off/quote-the-source-of-a-decision.md) of the user or a project file, the spec, base, candidate commit and instructions to run the project. Exclude the author's report, proposed verdict and conversation. First check whether the spec omitted or contradicted the user's intent, or added a rule that nobody settled. Then check each criterion against the change, including affected callers, unchanged behaviour and edge cases the implementer's tests missed.

Use the surface the claim is about. Exercise an HTTP contract over HTTP, a UI interaction in the running app and a CLI through its actual command. Check side effects in isolated test data. Report the scenario, expected and observed result, command or artifact and the revision checked. A green suite alone cannot establish untested behaviour.

| Verdict | Next action |
|---|---|
| `pass` | Deliver only if every required criterion has evidence, the full gate passed and the candidate still matches the verified revision. |
| `fail` | Send the failing example and criterion back for correction. If the spec drifted, repair it against the original request first. Recheck the integrated result with a fresh verifier. |
| `cannot verify` | Investigate the missing evidence, environment or access. Try an equivalent independent check. If the gap remains after three reviews, stop and report the work as unverified with what is missing. |

### 6. Recover or finish

For a failed check, identify the cause and retry with a specific change. When two attempts rely on the same failed premise, test that premise before another fix. Seek a fresh diagnosis if needed. A repeated technical failure alone is no reason to ask the user to choose a fix. Never weaken a criterion, remove a valid test or invent a user answer to continue.

Bound correction attempts across stage checks and final verification. Only defects in the change spend them, never a missing tool or a broken environment. Persist the remaining budget across restarts. At exhaustion, stop with the failing evidence, attempted remedies and a safe resume point. Distinguish an exhausted run from a pending user decision. The retry limit and its accounting need calibration before release.

Keep the original intent, decisions and sources, pending questions and retry history. For each task record its base, dependencies, checks and resulting commit. After an interruption reconcile these with Git before restarting a worker or applying a commit again. A changed candidate or requirement invalidates the previous verdict.

Keep the job worktree for review or resumption. When the user no longer needs a job, [remove its folder and state](decisions/hands-off/abandon-never-discards-work.md) without ever discarding uncommitted changes or commits that exist nowhere else.

On success, report the job worktree, branch and revision, what changed, evidence for the goal, assumptions and remaining risks. A blocked or unverified run must say exactly what remains. Leave the user able to resume without reconstructing the conversation.

## Shared engineering rules

Both clients start fresh general-purpose agents. The [build](../scripts/build.mjs) embeds the [shared engineering rules](decisions/hands-off/shared-engineering-rules.md) in the role files. It keeps its own list of rules per role, apart from the [catalog](../roles/catalog.json) that `delegate` uses.

| Role | Shared guidance | Responsibility in `hands-off` |
|---|---|---|
| [Implementer](../skills/productivity/hands-off/references/implementer.md) | [Test-driven development](../skills/engineering/tdd/SKILL.md) and [code design](../skills/engineering/code-design/SKILL.md) | Work within the assigned files and return test results and open decisions to the coordinator. |
| [Verifier](../skills/productivity/hands-off/references/verifier.md) | [Evidence, impact and verdict criteria](../skills/engineering/review-change/SKILL.md#evidence) | Check the integrated candidate against the original request and write a JSON verdict with evidence for each criterion. |

The coordinator decides what requires a user answer. The [job commands](../skills/productivity/hands-off/references/commands.md) enforce worktree identity, task scope, commit checks, the shape of a passing verdict and [the words that settle each criterion](decisions/hands-off/verdict-quotes-each-criterion.md). They cannot tell whether a fresh verifier produced it, so its independence rests on the instructions.

## Implementation boundaries

[Each workflow can be installed alone](decisions/hands-off/standalone.md). The supervised workflow retains its scripts, registered roles, checkpoints and failure policy. Use the [standalone exporter](../README.md#install-one-workflow-from-a-checkout) to bundle its companion instructions when installing it separately.

The [implementation spec](hands-off/SPEC.md) describes the current limits and the tests that exercise them. Background scheduling and GitHub events remain [future work](ideas.md).

## Acceptance cases

| Scenario | What must be observable |
|---|---|
| Fully specified request, including a multi-stage change | Zero questions, independent verification and a clean local delivery without checkpoint approval. |
| Two jobs in one repository, one with a single task | Distinct worktrees and branches. The user's checkout, staged edits and untracked files remain intact. |
| Several tasks with a dependency | One task runs at a time in the job worktree. The dependent task starts only after its prerequisites are committed with passing checks. |
| Interruption between a commit and recording progress | Resume the same job, record each change once and preserve any unexpected edits. |
| Missing business rule versus a rule already in the project | Ask only in the first case. No affected commit before the answer. The tests distinguish plausible alternatives. |
| Someone commits on the job branch | Between tasks the commit joins the job and the result needs another review. With a started task, explain how to return to the recorded commit without losing the changes. |
| An important choice appears mid-stage | Hold the affected change and start no other task. Resume with the answer in a fresh session, with the edits in place, and commit once. |
| Two technical failures with a discoverable fix | Diagnose and fix without a user answer. The supervised workflow still stops at its existing limit. |
| Green suite with a seeded regression or an incomplete spec | Independent verification catches the mismatch, correction fixes it and the new revision is verified. |
| Missing validation tool, stale verdict or exhausted retries | No false success. Recover where possible, otherwise report the precise gap and retain progress. |
| Unrelated edits or an unauthorized external action | Preserve the edits and the index. No unauthorized side effects. |

Use [independent observations](decisions/evals/independent-evidence.md) of each turn, Git history, hidden checks and seeded mistakes. Measure unnecessary interruptions and missed decisions separately. Track false passes, recovery, cost and elapsed time. The [measurements](measurements.md) distinguish offline checks of the mechanics from agent behaviour that still needs live observation.

## Sources of ideas

The pstack [feature playbook](https://github.com/backnotprop/pstack/blob/8dc8b6a4d148e04599f0f09ea5043e7a8f87a343/skills/poteto-mode/playbooks/feature.md) informs keeping coupled work with a single owner.

The pstack [autonomous run](https://github.com/backnotprop/pstack/blob/8dc8b6a4d148e04599f0f09ea5043e7a8f87a343/skills/poteto-mode/playbooks/autonomous-run.md), [figure-it-out](https://github.com/backnotprop/pstack/blob/8dc8b6a4d148e04599f0f09ea5043e7a8f87a343/skills/figure-it-out/SKILL.md) and [verification guide](https://github.com/backnotprop/pstack/blob/8dc8b6a4d148e04599f0f09ea5043e7a8f87a343/skills/create-verification-skill/SKILL.md) informed the use of experiments, explicit finish conditions and checks on the real product.
