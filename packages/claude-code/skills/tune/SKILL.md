---
disable-model-invocation: true
name: tune
description: Reads a project's `.harness/log.jsonl` and proposes the smallest change that would prevent each concrete failure seen twice, in one place. Use it when the user asks to tune the harness from its log. Do not use it to review code, to judge one stage, or when the project has no log.
metadata:
  author: edezacas
  version: "0.6.0"
---

Turn each correction the user keeps repeating into the smallest change that would prevent it, placed where it belongs, and propose nothing the log does not support.

## Always

- Propose and never apply. The user decides each proposal, and the report ends the turn.
- Read only `.harness/log.jsonl`, the project's instructions file, the list of skills available in this session and the `SKILL.md` of a skill you would place a rule in, to check what it already covers. The instructions file is `AGENTS.md`, or `CLAUDE.md` when there is no `AGENTS.md`, and if both exist as separate files read both. A `task` path in a line only groups lines by stage and by work, and is never a file to open, because finished works leave no plan in the tree.
- Keep what the log shows apart from what you infer, and cite every line you rely on by its `ts`.
- A failure repeats only when the same concrete failure shows twice, in any wording. Two different failures of the same kind are not a repeat.

## Flow

### 1. Read

Read the whole log. If it is missing or holds fewer than ten stages, say so and stop, because there is too little to tell a pattern from chance. A stage counts once a `check-scope` line for its task passes. A failing gate line without a task is the base failing before any plan, a fact about the repo and not about a stage.

### 2. Sort

Sort the lines into the four causes the log can show.

1. A gate step that fails, the same `step` twice.
2. Work outside the task, the same path in `outOfScope` twice.
3. Stages that needed more than one round to go green, by failing gate lines per `task`. Several passing gate lines for one task are fixes after review, not rounds.
4. Stages sent back after review, the `review` lines with who sent them and why.

The log has no line for a skill that never activates or for what the implementer reported, such as a test never seen failing. If no concrete failure shows twice, say so in one line and stop, without the report.

### 3. Place each repeat

For each repeated failure, find the smallest change that would prevent it and the one place it goes, and say why there. The place is an inference, since one project cannot prove a rule holds beyond it. Write every rule only from what the log says, without paths or names the log does not give.

1. **The project.** Something only this repo does, such as a pattern its own code already follows. A line for the instructions file, or a proposal to create `AGENTS.md` with it when there is none.
2. **A technology.** Something true in any project on that framework or library, such as an API that replaced a deprecated one. A change to the available skill for that technology. With none, a new skill once this log repeats two different failures of that technology, holding both rules, with when it would activate and why it deserves to exist. With only one, a line for the instructions file, noted as the seed of a later skill.
3. **Design or the way of working.** Something about structure, tests or the flow that does not depend on the technology. A change to the available skill on that subject, such as the one that sets how tests are written for a rule about tests, or a line for the instructions file when none covers it.

A change to an installed skill, or a new skill, is a draft the user carries to the kit's repo, where it is measured like any skill.

If the rule is already where it would go, do not propose it again. The log shows neither whether the rule was there when the failures happened nor whether a skill was read, so report the repeat and where the rule is, and propose nothing for it. A stronger level, a skill and then a hook or deny rule, needs evidence that the rule was in force and loaded when the failure repeated.

### 4. Propose and report

Write the report from `assets/report.md` in the user's language, with at most five proposals, the most repeated first, and the repeats that get none.

Propose a removal only with evidence, a run without the piece, in an eval or a real task, that did not fail. A log without failures is not evidence, because the piece may be what prevents them.
