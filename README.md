<div align="center">

# 🏭 ai-factory

**Small skills and subagents that take a coding agent from a vague prompt to code you can trust.**

Each one targets a single way agents go wrong, and stays only if evaluations show it helps.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-d97757.svg)](https://claude.com/claude-code)
[![Measured with evals](https://img.shields.io/badge/measured-with%20evals-2ea44f.svg)](docs/measurements.md)

[Installation](#-installation) · [What you get](#-what-you-get) · [Three ways to work](#-three-ways-to-work) · [Evidence](#-how-we-know-it-works)

</div>

---

## 🤔 The problem

An agent is at its most dangerous when it sounds sure of itself. It fills the gaps in your request with guesses, builds on top of them and reports success.

| Without ai-factory | With ai-factory |
|---|---|
| Guesses what you left unsaid | Brings you every open decision before writing code |
| Writes code first, tests maybe | Writes the test first and sees it fail |
| Adds layers and abstractions nobody asked for | Keeps just enough architecture |
| Leaves no trace of why it chose something | Records the decisions the code can't explain |
| One long session that drifts | Small stages, checked by scripts, with stops for your review |

The usual answer is more process around the agent. This project goes the other way, with short skills the agent picks up by itself when they are needed.

## 🔧 Installation

Choose your client, run the commands in your terminal, then start a new session.

<details>
<summary><b>Claude Code</b></summary>

**Install**

```sh
claude plugin marketplace add edezacas/ai-factory
claude plugin install ai-factory@edezacas
```

**Update**

```sh
claude plugin marketplace update edezacas
claude plugin update ai-factory@edezacas
```

You can also enable automatic updates or remove the plugin from `/plugin`.

</details>

<details>
<summary><b>Codex CLI</b></summary>

**Install**

```sh
codex plugin marketplace add edezacas/ai-factory
codex plugin add ai-factory@edezacas
```

**Update**

```sh
codex plugin marketplace upgrade edezacas
codex plugin add ai-factory@edezacas
```

To uninstall, run `codex plugin remove ai-factory@edezacas`.

If `codex plugin marketplace list` shows `edezacas` pointing to a local checkout, run `codex plugin marketplace remove edezacas` before adding the GitHub marketplace. After saving any personal changes, you can remove the old `ai-factory-implementer.toml` and `ai-factory-verifier.toml` files from `~/.codex/agents/`.

</details>

### Install one workflow from a checkout

From the repository root, build the packages and export the skill you want. Pick `codex` or `claude-code` and either `hands-off` or `delegate`. The destination must be a new directory under an existing parent. For example, choose one of the export commands below and start a fresh session.

```sh
node scripts/build.mjs
node scripts/standalone.mjs codex hands-off ~/.agents/skills/hands-off
node scripts/standalone.mjs claude-code delegate ~/.claude/skills/delegate
```

Each export includes its own scripts, templates and instructions. The build embeds the engineering rules in the `hands-off` role files. For `delegate`, the exporter bundles the companion guidance and roles in the exported folder. Rebuild and export again to pick up changes to the shared rules.

## 📦 What you get

### Skills

Most skills activate from what you ask. Invoke `delegate`, `hands-off`, `tune` and `models` explicitly.

| | Skill | Steps in when | What it does |
|---|---|---|---|
| 💬 | [**ask-me**](skills/productivity/ask-me/SKILL.md) | A request leaves something undecided | Interviews you with concrete proposals, so nothing is forgotten and nothing is decided on your behalf |
| 🧪 | [**tdd**](skills/engineering/tdd/SKILL.md) | Code adds or changes behaviour | Writes the test before the code and sees it fail. Tests come from your requirements and check what the code does, not how |
| 📐 | [**code-design**](skills/engineering/code-design/SKILL.md) | Code adds or changes behaviour | Keeps each concern in its place without new layers, no abstraction with a single implementation, operations safe to repeat |
| 📝 | [**write-why**](skills/productivity/write-why/SKILL.md) | The work is finished and verified | Records the decisions that are hard to reverse or surprising, and writes nothing if none qualifies |
| 🔎 | [**review-change**](skills/engineering/review-change/SKILL.md) | You ask to review a finished change against its spec | Has a subagent with empty context review it, past the diff too, and gives you findings worst first, each with its case, fix and cost, for you to decide |
| 🗂️ | [**delegate**](skills/productivity/delegate/SKILL.md) | You invoke the skill explicitly | Runs the whole task in order: clarify, plan, build in stages with subagents, check, stop for review |
| 🛠️ | [**hands-off**](skills/productivity/hands-off/SKILL.md) | You invoke the skill explicitly | Investigates, implements in an isolated worktree and requests independent verification. Pauses for consequential decisions. Experimental |
| 🎛️ | [**tune**](skills/productivity/tune/SKILL.md) | You invoke `/ai-factory:tune` in a project with a `delegate` log of at least ten stages | Reads the log and proposes the smallest change for each failure seen twice, for you to decide. It applies nothing |
| 🧠 | [**models**](skills/productivity/models/SKILL.md) | You invoke `/ai-factory:models` | Shows the model and effort of the implementer and the verifier, and changes them for every project or only this one |
| ⚙️ | [**init-project**](skills/productivity/init-project/SKILL.md) | You set up agent files for a project | Writes `AGENTS.md` and makes `CLAUDE.md` a symbolic link to it |
| 🧭 | [**product-context**](skills/productivity/product-context/SKILL.md) | You ask to write or review `PRODUCT.md`, `DESIGN.md` or `SECURITY.md` | Finds what the project already says, asks you about contradictions and open choices, and writes short rules for the agent. The parts for `DESIGN.md` and `SECURITY.md` are measured, the one for `PRODUCT.md` is not yet |
| 🅰️ | [**angular-conventions**](skills/stack/angular-conventions/SKILL.md) | You touch Angular code | Standalone components, signals, `inject()` and the new control flow |
| ⚡ | [**web-performance**](skills/performance/web-performance/SKILL.md) | A web app feels slow | Measures before and after every optimization |

### Subagents

| | Agent | Launched by | What it does |
|---|---|---|---|
| 🔨 | [**implementer**](roles/implementer.md) | `delegate`, once per stage | Builds one stage from its task file using `tdd` and `code-design`, touching only the files the task lists |
| 🔍 | [**verifier**](roles/verifier.md) | You, when you ask for a verification, or `delegate` | Checks a finished change against its criteria from empty context, tries the cases no test covers, reads who depends on what changed, and changes nothing. Carries `review-change` and runs on your session's model |

`hands-off` starts fresh general-purpose agents with [their own role files](docs/hands-off.md#shared-engineering-rules). Each implementer receives `tdd` and `code-design`. The verifier applies the review criteria from `review-change` automatically and returns JSON so the coordinator can request corrections.

### Models

`delegate` and `hands-off` coordinate on your session's model. In Claude Code the implementer runs on Sonnet with medium effort and the verifier on your session's model. To change that, invoke `/ai-factory:models` and say what you want. It writes the roles you change in `~/.claude/rules/ai-factory-models.md`, which you can also edit by hand:

```text
# Models for the implementer and verifier of ai-factory
- implementer: opus medium
- verifier: fable high
```

Each line has a role, a model (`sonnet`, `opus`, `haiku`, `fable` or `inherit`) and an optional reasoning effort. It applies to new sessions, and plugin updates leave it alone. The same file in a project's `.claude/rules/` wins there, and what you ask for in a request wins over both. On Codex use the model's full name, such as `gpt-6.2-sol`, and put the lines in `~/.codex/AGENTS.md` or in the project's `AGENTS.md`. The defaults are in [`clients/`](clients/claude-code/ai-factory-models.md), one file per client.

## 🧭 Three ways to work

### Hands-on

You work with the agent in one session and each skill steps in at its moment. Nothing to invoke.

```mermaid
flowchart LR
    A([Your request]) --> B[ask-me<br/>settle what is open]
    B --> C[code-design + tdd<br/>test first, simple code]
    C --> D[write-why<br/>record the decisions]
    D --> E([Done])
```

### Delegate

Start with a clean Git working tree and Node.js installed. Invoke `delegate` by name with your task. The main session plans the work and gives each stage to a fresh implementer with its own task file.

```mermaid
flowchart LR
    A([Your task]) --> B[Clarify<br/>with you]
    B --> C[Plan<br/>small stages]
    C --> D[Implementer<br/>builds one stage]
    D --> E{Scripts<br/>gate + scope}
    E -- fail --> D
    E -- pass --> F[Commit<br/>the stage]
    F -- next stage --> D
    F -- checkpoint --> G[You review]
    G -. optional .-> H[Verifier]
    G --> I[Record decisions<br/>and finish]
```

The work stays on its own branch with one commit per stage, and you merge it. `delegate` needs a `harness.json` at the project root with the gate's steps, and proposes one if there is none. It never merges, never pushes and never starts on its own.

<details>
<summary>Codex permissions and model settings</summary>

Subagents inherit the session’s permissions. Keep Git approvals available so the main session can create the branch and commit passing stages.

The implementer runs on `gpt-6.2-sol` with medium reasoning effort and the verifier on the same model with high, unless you [choose others](#models).

</details>

### Hands-off (experimental)

> Use hands-off to give orders of 10 or more a 10% discount.

The agent looks up how the project counts items and rounds money. If a business rule is missing, it asks about the outcome, then continues with your answer. Each job gets a sibling Git worktree. Tasks run one at a time. The coordinator checks and commits each one, runs the project checks and requests a fresh review against the original goal.

You get a local branch, commit and evidence, or an explanation of what remains unverified. Resume by job ID in the same local repository. Nothing is pushed or merged into your branch. See [the workflow](docs/hands-off.md) and [command reference](skills/productivity/hands-off/references/commands.md).

Use Git, Node.js 20.11 or later and a client with subagents and write access to the Git directory and sibling worktrees. The job worktree needs its own project setup. The scripts have offline coverage. [Live runs](docs/measurements.md#hands-off-live-trials) cover a small, a medium and a large task, on Claude Code only. On the medium one it matched the quality of a [plain session](docs/measurements.md#hands-off-against-a-plain-session) at about four times the cost. The large one finished without questions in 3 of 3 runs, for $1.01 to $1.59. One of those deliveries had a defect in overlapping calls that its verifier missed, so review the branch before you merge it.

<details>
<summary>Access to the job worktree</summary>

The job worktree is a sibling of your project, so the client needs write access to the parent folder. Installing dependencies there may need the network. Start the session from the project with one of these commands, or approve each request as it comes. Both give the session access to every project in that folder.

```sh
claude --add-dir ..
codex --add-dir .. -c sandbox_workspace_write.network_access=true
```

</details>

### Which one?

| | Hands-on | Delegate | Hands-off |
|---|---|---|---|
| **You** | Follow the work as it happens | Take part in the analysis, then review at checkpoints | Set the goal and settle consequential choices |
| **Good for** | A limited quota, quick changes | Order and traceability, work that spans sessions | Work you can describe through observable outcomes |
| **Cost** | Baseline | About 2.3 times for one session, about twice on a large task, measured in November 2026 on an earlier version | About 4 times on one medium task, measured with Sonnet |
| **Quality** | Baseline | Equal results on hidden tests and seeded errors | Equal on that task. With a business rule missing it asked in 15 of 16 runs, and a plain session in none of 3 |
| **Main session** | Measured on Sonnet and Opus | Your strongest model. Every figure here was measured with Opus | Coordinates workers and a fresh verifier. Measured with Sonnet in every role, except one run coordinated by Opus |

## 📊 How we know it works

Instructions that read well don't always change what an agent does, so every piece is tested. Each task runs several times, with the piece and without it.

| Piece | Without it | With it |
|---|---|---|
| `ask-me`, on two vague requests | Its first description triggered in 1 of 10 runs | 10 of 10 after rewording, and it stays out of a rename and a question |
| `tdd`, on two small coding tasks | No tests in 10 of 10 runs | Tests in 10 of 10 |
| `code-design`, a webhook nobody said could be redelivered | Deduplicated in 1 of 10 | 10 of 10 |
| `init-project`, on `/init` | `AGENTS.md` with `CLAUDE.md` linked in 0 of 9 | 9 of 9 |
| `angular-conventions`, on review | `effect()`, `@empty` and `inject()` in 0 of 3 | 3 of 3 |

Some behaviour has no "without" side, so it is tested on its own.

| Piece | Situation | Result |
|---|---|---|
| `delegate` | A new session finds a stage waiting for your answer | Asked the pending question, closed the stage and waited for review in 6 of 6 runs |
| `delegate` | A stage fails its checks twice | Stopped and asked before trying again in 3 of 3, although the fix was simple |
| `verifier` | An error hidden under a green test suite | Failed the change and named the broken criterion in 3 of 3 |
| `verifier` | The correct change | Passed it in 3 of 3 and left the working tree untouched |

Three things are measured in every run.

- **Quality.** A judge model checks the assertions. Shell commands check what a command can decide, such as hidden tests the agent never saw and seeded errors its tests should catch.
- **Activation.** Did the agent pick up the skill when it should, and leave it alone when it shouldn't?
- **Efficiency.** Turns, tool calls, tokens, cache use, peak context and cost.

### What we don't know yet

- Most figures come from a few runs on a small project, so a real one may behave differently.
- `web-performance` has no numbers. Its work is measuring in a browser before and after each change, which these runs cannot check.
- When a task leaves a behaviour open, the `implementer` declared its choice in 18 of 18 small runs, but left it without a test in 4.
- The `verifier` and `review-change` are measured on small changes only, and what `review-change` adds to the `verifier` is not proven.
- The latest `delegate` has not been run with agents on Codex, and `hands-off` never has.

Every figure, with its iteration and model, is in [docs/measurements.md](docs/measurements.md).

<details>
<summary><b>Run an evaluation yourself</b></summary>

<br/>

With Node 20.11 or later, preview the delegate decision cases offline. This prints the selected cases and settings without calling a client or creating a workspace.

```bash
node evals/run.mjs --suite delegate/decisions --dry-run
```

Removing `--dry-run` spends Codex quota. The suite runs cases 25, 26 and 27 three times each, one at a time, with the installed plugin. It checks the stage commits and tests. [Replay and calibration](evals/README.md) cover private replies, decision boundaries and delivery. Add `--grade` to judge the conversation. To run just one attempt, add `--id 25 --runs 1`.

Individual cases outside suites still use Claude Code and its judge by default. This command uses your Claude Code account.

```bash
node evals/run.mjs --only ask-me --id 6 --runs 1
```

Results land in `evals/workspace/iteration-N/`. The suites, the runner's options and its traps are in [evals/README.md](evals/README.md).

</details>

## 🧱 Principles

- **One skill, one problem.** If it needs an "and" to explain, it's two skills.
- **Short.** The goal and the constraints, not steps a good model already knows.
- **Activation.** Most skills activate from the request. Invoke `delegate`, `hands-off`, `tune` and `models` by name. The standalone `review-change` skill opens only when you ask for a review.
- **Measured, or removed.** A piece stays only if the numbers show it helps, or if its work cannot be measured here and that is said.

## 📚 Go deeper

| | |
|---|---|
| [docs/brief.md](docs/brief.md) | What is built: goals, modes and phases |
| [docs/decisions/](docs/decisions/) | Each decision of the kit, with its reason |
| [docs/measurements.md](docs/measurements.md) | Every measured result |
| [PLAN.md](PLAN.md) | The next steps |
| [docs/ideas.md](docs/ideas.md) | Ideas waiting for a condition |
| [AGENTS.md](AGENTS.md) | How the repo is laid out and its conventions |
| [evals/README.md](evals/README.md) | How to run and write the evals |

## 🙏 Credits

The interview approach owes a lot to [Matt Pocock's skills](https://github.com/mattpocock/skills) and to [skill-factory](https://github.com/eferro/skill-factory) by eferro.

## License

[MIT](LICENSE)
