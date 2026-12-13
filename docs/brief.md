# Brief

What is being built and why. How each piece works is in its own file, the skill, the agent or the script. What is left to do, and the condition each later idea waits for, is in `PLAN.md`. The figures behind the decisions, in full, are in `docs/measurements.md`.

## Problems to solve

1. From a prompt, find out everything really needed.
2. Define a spec that tells the agent what we want to achieve.
3. Plans too big for one session: split them into small tasks.
4. Tests independent of the implementation, not written just to match it.
5. A document with what matters and the code does not show.
6. All of it under good practice: clean code, only necessary comments, maintainable and readable code, architecture fitted to the context, no over-engineering.

## Decisions

- The code and its tests are the source of truth. A document exists only to add what cannot be deduced from them.
- Start minimal: skills, then one subagent. An orchestrator script, a ledger and optimizations come only if data justifies them.
- Before writing a skill, run the task without it and confirm the agent fails at what the skill would fix. If it does not fail, do not write it. A finished skill reopens only on a failure that repeats in real work.
- Skills are short `SKILL.md` files in the agentskills.io format, with the goal and the constraints and no steps the model already knows. Names stay unique, because installing makes them flat.
- Persisted documents and artifacts are in English, and the dialogue is in the user's language.
- Claude Code and Codex CLI distribute the same skill catalog. Both use the same project files, scripts and templates.
- Role instructions live in `roles/`. Each client adapter builds a dispatch guide and native agent files. Claude Code registers Markdown agents and preloads skills. Codex packages TOML role files with their required skills embedded. Both parents launch a fresh subagent and retain its identifier for corrections. The Codex verifier inherits the parent sandbox.
- A project holds only its own files: `harness.json` at the root, `AGENTS.md`, `docs/decisions/`, `docs/plans/<work>/` while that work is open, and `.harness/log.jsonl`, which ignores itself in git.
- The scripts read the project's gate steps from `harness.json`, written by `delegate` during its analysis. No other skill writes it, because the file serves only `delegate`. Parsing `AGENTS.md` was rejected, since it is written for people and breaks when reworded.
- The main session uses the user's model. The Claude benchmarks use Opus as the main session, Sonnet for implementation and Haiku for work excluded from TDD. Codex reads its defaults from `clients/codex/agents.json` at build time. The parent requests low reasoning effort for implementation and leaves verification to Codex's subagent defaults. Setting the model to `inherit` omits the model argument independently of the reasoning effort. The role TOML is read after model selection.
- What a project learns stays in the project, in its `AGENTS.md`, local skills and policy. It moves into the kit only when it repeats in two projects, by hand, with an eval.
- The harness does not edit itself. Scripts write a log, a skill invoked by name reads it and proposes, and the user approves.
- Unattended execution is not a requirement. The orchestrated mode advances on its own between checkpoints, and that is enough until data says otherwise.

## Two modes

- **Hands-on (phase 1)** is for a limited AI quota. The developer works with the agent in one session and there is no orchestrator. The agent discovers each skill by its description: `ask-me` when something is undecided, `code-design` and `tdd` when writing code, and `write-why` when the work is finished and verified, while the agent that did it still has the context.
- **Orchestrated (phase 2)** is an ordered way to do any task with agents, large or small, for a quota that can pay for it. The developer invokes `delegate` by name. The session plans, delegates each stage to a subagent, reviews and stops at checkpoints, and the phase 1 skills work inside the subagents.

Phase 2 is a mode the user chooses, not a remedy for phase 1 failing. It was first justified by tasks that do not fit one session, and was to be abandoned if it cost more than twice phase 1. That changed on 2026-11-11. It costs about 2.3 times a hands-on Opus session on tasks that fit one session and about twice on a large task, with the same hidden tests and mutants, and the extra is the orchestration in the main session. The cost is accepted for the order and traceability it gives. The mode is still abandoned if checkpoints are skipped in more than one run of three, because then the problem asks for phase 3.

## Skills: what the text of each does not say

- **tdd** does not set the flow. Who writes the tests, in what batches, and running the whole suite belong to whoever uses it. ZOMBIES, predicting the failure, a final gap pass and "try to break it" were removed because they generated work, and they come back only if measurements ask for it.
- **code-design** keeps its idempotency rule unconditional. A webhook whose redelivery nobody mentioned was deduplicated in 10 of 10 runs with the rule against 1 of 10 without it. When the rule applied only to operations that "can be retried", the agent skipped it whenever the request did not mention retries. Two rules were dropped by choice. Code for a possible future was added only when the request mentioned that future. Business rules kept out of the service moved a one-line rule out in 9 of 9 runs against 0 of 3, a result not worth a function per one-line rule. The contracts and the decisions named in the reply have no eval case yet.
- **write-why** comes from `decision-records` in edezacas/agent-skills. Its description must say that it writes nothing when no decision deserves a record, because a record per activity is the failure it prevents.
- **angular-conventions** measures conformity with the author's conventions, not quality. Opus already writes most of them alone. `effect()`, `@empty` and `inject()` on review pass 3 of 3 with it and 0 of 3 without.
- **init-project** writes `AGENTS.md` and makes `CLAUDE.md` a symbolic link to it, so there is one text for every tool. Without the skill, `/init` wrote only `CLAUDE.md` in 9 of 9 Opus runs, and with it the pair in 9 of 9.
- **web-performance** is kept without numbers. Its work is measuring in a browser before and after each change, which the evals cannot check. It is read in 3 of 3 runs on a page that feels slow and in none of 12 that ask for advice.
- **splitting** was tried and removed. Inside one session it doubled or tripled tokens and did not activate on its own. In the orchestrated mode splitting is the plan, so its cost is the price of the mode.

## Orchestrated mode: the design and its reasons

An earlier orchestrator built on the same idea gave good results, but its runs were slow and expensive. Its subagents received context that was not narrow enough and analysed the code again to fill it in. Two lessons came from real use. When a subagent did the clarifying, the orchestrator lacked part of the information. And a verifier that started from empty context, on a different model from the implementer, caught failures that had slipped past.

So the main session keeps the whole analysis and delegates only tests and code, each subagent starts from empty context with only what its task needs, and a separate agent verifies when the user asks. Each piece follows, with the reason for it.

- **`delegate` is a skill invoked by name**, never self-activated. A command would do the same, but a skill carries its assets and installs like the others.
- **The user takes part in analysis and specification only.** The main session analyses, runs `ask-me` itself and keeps what it learns. `Explore` only locates code, and the main session reads what it will quote. The fixture is too small to test this split, so it stays a hypothesis.
- **The task file is the implementer's whole context**, which is what stops subagents from analysing the code again. It has no section for open decisions, because a task with one is not delegated. Its size cap is a line in the template and moves to a script only if it is broken twice.
- **All task files are written before the first stage**, so the analysis is in files before any `/clear`.
- **The main session keeps the whole conversation through every stage.** Its analysis and the discussion with the user are what let it judge each implementer's report. Every later call rereads them, and that cost is accepted, though in one real work a fresh session would have saved about half of it. The user can still run `/clear` and `/delegate` once the plan is committed, because the work resumes from `PROGRESS.md`.
- **The implementer decides only what no test can observe**, and otherwise stops and reports. It follows that in about 3 runs of 10, and two rewordings did no better, because the gap shows only once the code is being written. When it does not stop it names the choice under `Open`, which is the second line of defence. The first is the main session's analysis, which asked the user about the same gap before any plan in 3 of 3 runs, so the rule's text stays as it is. The decisions in its report are what `write-why` needs at the end.
- **Haiku gets only what `tdd` excludes.** Code that changes behaviour goes to Sonnet, because a wrong result costs more in review and retries than it saves.
- **Review per stage is two scripts, not a judgement.** On a large task, reading every diff cost more and found nothing the scripts missed, though that evidence is weak. The main session still reads the diff when the report carries a decision or something open, and that part is not relaxed, because in two real works it found a design flaw and two fixture problems with the gate green.
- **The scripts live in the installed skill**, and only `harness.json` lives in the project. They are Node with no dependencies, so they run the same on Windows, macOS and Linux. A human can run them.
- **Every run of a script appends one line to `.harness/log.jsonl`**, pass or fail, so there is evidence to tune on. The log ignores itself in git, so it never enters a stage's commit and does not survive a clone.
- **The implementer validates each affected area before reporting**, with the area's full suite, to catch regressions outside its focused tests. Other suites and slow steps wait for the gate at stage close, so they run once.
- **An ordinary stage runs only the gate steps of the areas it changed**, with `--affected`. The full gate runs on the untouched tree, at every checkpoint, and at the end if a fix came after the last one. Closing cost about 140 s a stage in a project with an API and a client. The script chooses from the `paths` of each step in `harness.json`, which the user confirms once, and not from a selection in each task file, which would depend on the model every time. When it cannot tell, because a changed file is in no `paths` or there are commits since the last stage, every step runs. A stage that breaks another area is seen only at the next full gate, and that delay is accepted.
- **The task file copies the project's rules instead of pointing to a guide.** In one real work three task files told the implementer to read the design guide, none of the three opened it, and one stage came back for breaking a rule in it.
- **The main session looks at the running app before a checkpoint with visible changes.** In the real logs many of the stages sent back were for how the screen looked, which no gate step sees.
- **A fix after review is logged by `stage.mjs`.** The implementer reports `done` only after its own checks pass, so the scripts mostly see green, and in three real works the log had no failure while the user had asked for two fixes and one stage had been rejected. It is an argument of a script every round already runs, so it costs no call and is not a step to forget.
- **Mechanical steps are folded into as few calls as possible**, because every tool call rereads the whole session.
- **One branch per work and one commit per green stage.** They cost 17 % more than working without them, with the same result, and they stay. `delegate` refuses to start on a dirty tree, so the scope check always compares with `HEAD` and a failed stage is undone alone.
- **`stage.mjs` warns of commits made since the last stage**, because a commit by the implementer hides its work from the scope check. It only warns, since the commit may be the user's.
- **`PROGRESS.md` holds state, and `write-why` holds reasons.** It does not record the gate and scope results, because it is written before they are known and a committed stage has passed both, the gate at least for the areas it changed.
- **The plan folder is deleted when the work ends.** A finished plan goes stale and misleads the next agent that reads it as current, and git keeps it.
- **The gate runs on the untouched tree before any plan.** Starting on a broken repo makes every later stage harder to judge, so a base that fails is a decision for the user.
- **Checkpoints are one more decision of the analysis**, never one per stage by default.
- **A checkpoint is the end of the turn, and nothing enforces it.** If the main session goes on past checkpoints, that failure is what justifies phase 3, not a patch in the skill.
- **One stage at a time.** Subagents are for work that only reports back, and agent teams only if the agents must talk to each other. Two stages in parallel cannot be closed by the scripts, because the scope check, the gate and the commit all see the whole tree, and the way out is a worktree per stage, which is not wanted in this mode. Parallel stages come back with the unattended mode.

Rejected for good:

- **An orchestrator, area leads and workers**, or any fixed chain of specialist subagents. Leiva and the Terminal-Bench data agree it is cost without gain on frontier models. Claude Code allows it, so the reason is cost and not the tool.
- **More agents in parallel than can be verified.**
- **A required model for the main session.** The redesign rejected Fable because the measured problem is the cost of the main session. Since 2026-11-12 the model is the user's choice per work, and one real work has run on Fable. Its cost against Opus is not measured.
- **Auto-applying `tune` proposals.** If approval becomes the bottleneck, that is a phase 3 question.
- **A `hexagonal` skill.** `code-design` covers most of it, and a skill that can add layers would pull against one that holds them back. If a dependency that makes tests slow or brittle needs a port, that is a line in `code-design`. It was not measured, so this is judgement.

## Verifier

Verification is also available outside `delegate`. The shared verifier role uses `review-change` for the review method and report. It receives what to verify against, a task file, a plan or the user's description, and a git base, and takes the diff itself. It starts from empty context and never receives the author's report or opinion, because that is what caught failures that had slipped past in the earlier orchestrator. The Claude verifier has no edit, write or delegation tool. Its shell can still write, so its text keeps scratch files outside the repo. Its report is a decision report, findings worst first with their case, fix and cost, and a verdict, so the user decides what to do with each.

- **`review-change` is the same review invoked by the user at any time** against any spec. A session that saw the change launches a subagent with empty context, the verifier or any other, and reviews in the session only when there are no subagents, saying the review was not independent. It cannot have `disable-model-invocation`, because such a skill cannot be preloaded, so only its description keeps it from opening on its own. It was written after real works showed the verifier missing what lies outside the diff and the plan, and the one seeded case where the fixture showed that is a response shape that breaks its siblings and their client. It was caught in 3 of 3 runs with the skill and 0 of 3 without, but a later run without it caught it in 3 of 3, so the fixture does not prove the gain. A behaviour is met only when seen running, while structure can be met by reading, because the misses in real works were behaviour judged by reading.

- **It inherits the session's model**, as `delegate` does, so nobody spends a model they did not choose, and whoever launches it can name another. In `delegate` it still differs from the implementer, which runs on Sonnet. In a hands-on session it is the author's own model and only its empty context differs. What that loses is not measured.
- **It runs only when the user asks.** Its description says so, and nothing else can enforce it. With it installed it was never launched in three `delegate` runs and three hands-on runs that did not ask for it, and those runs cost the same as without it.
- **`delegate` offers it at the last checkpoint, not when the work ends**, because approving that checkpoint deletes the plan folder, which holds the criteria it checks against. The line also says what to hand it, the path of `PLAN.md` and the branch's starting commit. With the line, `delegate` offered it and did not launch it in 3 of 3 runs where nobody asked, and in 3 of 3 where the user asked it launched it with those two and nothing else, and waited for approval after its verdict. On a one-stage work the verification added about a quarter to the cost.
- **Its rules are few, and only one has been measured.** On a small change it passed a correct implementation and failed a seeded error under a green suite in 3 of 3 Opus runs each, naming the criterion and leaving the tree as it was. Without the rule that a green suite is not evidence, Opus did the same. On Sonnet the verdict was also the same, but the verifier saw the failure by running it in 3 of 3 runs with the rule and 0 of 3 without, where two of the three were probes that broke. The rule stays on that weak signal. The seeded error can be found by reading one line, so nothing here shows the verifier on a large change, or on a failure that only running reveals.

## tune

- **It sees one project's log**, so it cannot prove that a failure belongs to more than the project, and the place it gives a rule is an inference. The kit is installed outside the repo, so a change to a skill is a draft the user carries here, where it is measured.
- **It counts only the same concrete failure twice**, not two failures of one kind. A new skill needs two different failures of one technology, because one is a line.
- **It does not escalate a rule that already exists.** The log shows neither whether the rule was there when the failures happened nor whether a skill was read, so a hook or deny rule needs other evidence.
- **It never opens a task file named in the log.** Finished works leave none in the tree, and git loses them when a rejected branch is deleted, which is why a `review` line carries its reason.
- **Two failures stay out of its sight.** A skill that never activates leaves no line, and the implementer's reports never reach the log, so a test never seen failing does not show either. Both stay manual notes.
- **A removal needs a run without the piece that does not fail.** A log without failures is not evidence, because the piece may be what prevents them. A model change is the moment to look for removals.
- **Measured on seeded logs, and run on one real log.** On Sonnet 0.5 made one proposal for one failure repeated in other words, and none on a clean log or when no failure repeats, in one sentence and without the report. Two Vitest failures, each repeated, gave one new skill with both rules. A rule already in `CLAUDE.md` or in the installed `tdd` was cited and not proposed again, with no hook. On its first real log, 15 stages on Opus, 0.4 rightly proposed nothing, and the one wrong line it added, a threshold of its own, did not repeat in six runs of a seeded case.

## What the design relies on in Claude Code

Confirmed in its docs, except the last two items.

- The `skills` field in an agent definition injects the full skill at startup. Subagents read `CLAUDE.md` but do not inherit the parent's skills.
- A skill with `disable-model-invocation` cannot be preloaded, so the implementer preloads `tdd` and `code-design`, never `delegate`.
- A subagent receives its own prompt, the delegation message, `CLAUDE.md` and a git status, never the conversation. It can be resumed to ask for adjustments.
- `model` in an agent accepts `sonnet`, `opus`, `haiku`, `fable`, a full model ID or `inherit`, and a model passed at launch wins over it.
- A subagent can launch subagents unless `Agent` is left out of its `tools`.
- Nothing in an agent definition stops the main session from delegating to it on its own. Only the description guides that, and a deny rule on the agent would block the user's request too.
- The hook after each delegation is `SubagentStop` in `settings.json`, matched by agent name. The parent's `stream-json` carries a subagent's tool calls and results.
- In the plugin, skills and agents are namespaced (`/ai-factory:delegate`, `ai-factory:implementer`), `${CLAUDE_SKILL_DIR}` is replaced only in `SKILL.md`, not in a file it references, so `delegate` takes its folder from the base directory shown on load, and users get a change only when `version` in `plugin.json` goes up.
- Seen in a run, not in the docs: an agent file copied during a session is not loaded in that session, and the main session falls back to a `general-purpose` agent on its own model.
- For anything kept outside a project, a plugin's `CLAUDE_PLUGIN_DATA` folder is deleted on uninstall, and no hook runs then. In one probe under `claude -p`, a variable a plugin's `SessionStart` hook wrote to `CLAUDE_ENV_FILE` reached Bash in the main session and in a subagent.

## Clients and packages

- Adding a client takes its adapter in `clients/`, its distribution entry, its eval adapter in `evals/clients/` and its tests. If it needs a change in `delegate`, a role, a script, an eval case or the eval runner, a client dependency is in the wrong place.
- Each client runs its evals whole, judge included, so a result compares only with runs of the same client. A judge from another client would make clients comparable, but every run would then depend on two clients.
- Claude's model aliases and tool names stay in its adapter, so no other client has to interpret them. Writing the agents in Claude's format and translating from it was rejected for that reason.
- Codex marketplace installation puts the role files in the plugin cache. A fresh default subagent reads the relevant file before starting work. This keeps the two-command install independent of profile writes to `agents/`.
- Codex evals check the cached package and infer a default child’s role from the TOML path in its spawn message or, when encrypted, its first command.
- The Codex agents carry the text of their required skills, which avoids a lookup at run time. A required skill that gains files of its own needs another way.
- Codex agents inherit the parent's sandbox and approvals, so the package does not declare the verifier read-only. A guarantee would need a separate sandboxed session and a write seen denied.

## Phases and stop criteria

1. Hands-on: the skills, each discovered on its own, in a single session. Built.
2. Orchestrated: `delegate`, the implementer, the scripts, the verifier and `tune`. Built.
3. Only if unattended execution or real parallelism is needed: a minimal TypeScript orchestrator, a state machine and files. The unattended case in mind is a run started from a GitHub issue that ends in a pull request, noted in `PLAN.md`. Later, if data justifies it, a structured ledger with context slices per role, a stable prefix for prompt caching and a model per phase.

Each phase measures tokens, time and failures detected per task against the previous one. If it does not improve, do not move on.

## References (use as ideas, do not copy)

- https://github.com/edezacas/agent-skills: `tdd`, `code-design`, `decision-records`, and the eval runner.
- https://devexpert.io/blog/harness-engineering (Leiva): the six pieces of a harness, scripts over text for what admits no exception, grow only on a repeated failure, remove layers that stop paying.
- https://www.anthropic.com/research/effective-harnesses-for-long-running-agents: `init.sh`, progress file, one feature per session, the session start routine, end-to-end checks.
- Anthropic's *Components of agent memory* (2026-11-06): telling an agent to read its memory before answering roughly doubled a model's score, though it measured an agent's own notes, not a repo's records.
- https://github.com/eferro/skill-factory: ideas for most of the skills.
