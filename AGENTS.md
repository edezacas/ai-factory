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
npm test                                   # offline runner, adapter, script and plugin tests
node evals/run.mjs --suite delegate/decisions --dry-run  # preview without a client or tokens
node evals/run.mjs --only ask-me --cases 1 --runs 1  # smoke test; results in evals/workspace/iteration-N/
node evals/run.mjs --regrade --iteration N  # re-grade without re-running
node evals/replay.mjs "$run_dir"             # offline process checks, see evals/README.md
node --test skills/productivity/delegate/evals/calibrate.mjs  # offline with acme-app dependencies
node --test evals/clients/                  # adapter contract
node --test skills/productivity/delegate/evals/scripts.test.mjs
codex plugin marketplace add .              # once in a clean Codex eval profile
codex plugin add ai-factory@edezacas        # before --client codex
```

## Structure
```
skills/<category>/<skill>/   # SKILL.md, assets/, evals/ (cases, files/, hidden/ for checks)
roles/                       # role bodies shared by every client
clients/<client>/            # what the build needs per client
packages/<client>/           # generated; edit the inputs and rebuild
evals/clients/<client>.mjs   # what the runner needs per client; contract in evals/lib.mjs
docs/decisions/<domain>/     # one record per decision of the kit, with its reason
docs/measurements.md         # every measured result; add a row when a measurement decides something
PLAN.md                      # only the next steps; delete an item when it is done
docs/ideas.md                # ideas waiting for a condition
```

## Conventions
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

## Gotchas
- `--suite delegate/decisions` selects 25, 26 and 27 with Codex, three runs each, serial, checks only. Narrow with `--id` or `--cases`, opt into semantic assertions with `--grade`. For Claude select `--client claude` and an explicit `--permission-mode`. Outside suites the default remains Claude with a judge.
- A string in a case’s `checks` expands the matching `checkGroups` entry in place. Keep the reference before its mutants. The cache is local to one disposable workdir and assumes fixed dependencies.
- Process checks use the turn evidence in [evals/README.md](evals/README.md). Replay prints JSON and preserves the original results. Missing worker identity is unknown.
- Use either fixed `replies` or a bounded `conversation` with private answers. Review routing failures separately. The `ask-me` cases still check one round
- The judge sees input files cut to 2,000 characters, so no assertion can depend on the end of a long one
- A case that invokes its skill has no comparable run without it: use `--configs with`
- Claude: a with-skill run with `skill_read=false` is a baseline. Run activation cases with `--model claude-opus-5-5`; Sonnet rarely opens a skill
- Claude: `delegate` cases need `--configs with --model claude-opus-5-5 --permission-mode bypassPermissions --also ask-me,tdd,code-design,write-why`, plus `review-change` for cases 15 to 24. `dontAsk` refuses writes under `.claude/`, and the roles preload those skills
- Codex: the plugin installs every skill in the profile, so there is no run without the skill and no `--also`. Its judge is Codex, so results compare only with Codex runs
