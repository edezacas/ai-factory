# ai-factory

## Overview
Skills and subagents that take an agent from a prompt to validated code: clarify, spec, small tasks, independent tests, recorded decisions. Goals, modes and phases are in `docs/brief.md`, and each decision with its reason in `docs/decisions/`.

## Stack
- Skills: `SKILL.md` in the agentskills.io format, shared by every client; a dependency-free Node build makes one package per client
- Evals: Node, no dependencies; each client runs its own agent and judge, Claude Code by default

## Commands
```bash
node scripts/build.mjs                      # regenerate packages after changing skills, roles or clients/
node scripts/build.mjs --check              # stale or unexpected generated files
npm test                                   # every offline test except the calibration
node --test skills/productivity/delegate/evals/calibrate.mjs  # calibration, needs acme-app's dependencies
```

## Structure
```
skills/<category>/<skill>/   # SKILL.md, assets/, evals/ (cases, files/, hidden/ for checks)
roles/                       # role bodies shared by every client
clients/<client>/            # what the build needs per client
packages/<client>/           # generated; edit the inputs and rebuild
evals/README.md              # how to run and write evals, with their traps
evals/clients/<client>.mjs   # what the runner needs per client; contract in evals/lib.mjs
docs/decisions/<domain>/     # one record per decision of the kit, with its reason
docs/measurements.md         # every measured result; add a row when a measurement decides something
PLAN.md                      # only the next steps; delete an item when it is done
PROGRESS.md                  # read before resuming hands-off development and update at handoff
docs/ideas.md                # ideas waiting for a condition
```

## Conventions
- Before running, adding or changing an eval, read [evals/README.md](evals/README.md). Live runs spend quota
- Categories: `engineering`, `stack` (one technology only), `performance`, `productivity`
- `CLAUDE.md` is a symlink to `AGENTS.md`; edit `AGENTS.md` only
- Persisted documents are in English; the dialogue is in the user's language
- Skills state the goal and constraints, not steps the model already knows; under 500 lines, templates in `assets/`
- Every description says when to use the skill and when not to; no skill names another
- Every change to a `SKILL.md` bumps `metadata.version`
- Adding a client touches only `clients/<client>/`, `evals/clients/<client>.mjs` and their tests
- Cases name no client: `"invoke"` for a skill called by name, `"agents"`, `$SKILLS_DIR`
- Prefer a check to an assertion; a `guardrail` assertion never counts as evidence
- Three runs per case; a difference that is not `separated` is not evidence
- Record every decision of the kit with the `write-why` skill, in `docs/decisions/<domain>/`; `docs/brief.md` holds no decisions
