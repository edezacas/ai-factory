<div align="center">

# 🏭 ai-factory

**Small skills and subagents that take a coding agent from a vague prompt to code you can trust.**

Each one targets a single way agents go wrong, and stays only if evaluations show it helps.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-d97757.svg)](https://claude.com/claude-code)
[![Measured with evals](https://img.shields.io/badge/measured-with%20evals-2ea44f.svg)](docs/measurements.md)

[Installation](#-installation) · [What you get](#-what-you-get) · [Two ways to work](#-two-ways-to-work) · [Evidence](#-how-we-know-it-works)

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

## 📦 What you get

### Skills

They activate on their own from what you ask. Only `delegate` and `tune` wait to be invoked.

| | Skill | Steps in when | What it does |
|---|---|---|---|
| 💬 | [**ask-me**](skills/productivity/ask-me/SKILL.md) | A request leaves something undecided | Interviews you with concrete proposals, so nothing is forgotten and nothing is decided on your behalf |
| 🧪 | [**tdd**](skills/engineering/tdd/SKILL.md) | Code adds or changes behaviour | Writes the test before the code and sees it fail. Tests come from your requirements and check what the code does, not how |
| 📐 | [**code-design**](skills/engineering/code-design/SKILL.md) | Code adds or changes behaviour | Keeps each concern in its place without new layers, no abstraction with a single implementation, operations safe to repeat |
| 📝 | [**write-why**](skills/productivity/write-why/SKILL.md) | The work is finished and verified | Records the decisions that are hard to reverse or surprising, and writes nothing if none qualifies |
| 🔎 | [**review-change**](skills/engineering/review-change/SKILL.md) | You ask to review a finished change against its spec | Has a subagent with empty context review it, past the diff too, and gives you findings worst first, each with its case, fix and cost, for you to decide |
| 🗂️ | [**delegate**](skills/productivity/delegate/SKILL.md) | You invoke the skill explicitly | Runs the whole task in order: clarify, plan, build in stages with subagents, check, stop for review |
| 🎛️ | [**tune**](skills/productivity/tune/SKILL.md) | You invoke `/ai-factory:tune` in a project with a `delegate` log of at least ten stages | Reads the log and proposes the smallest change for each failure seen twice, for you to decide. It applies nothing |
| ⚙️ | [**init-project**](skills/productivity/init-project/SKILL.md) | You set up agent files for a project | Writes `AGENTS.md` and makes `CLAUDE.md` a symbolic link to it |
| 🅰️ | [**angular-conventions**](skills/stack/angular-conventions/SKILL.md) | You touch Angular code | Standalone components, signals, `inject()` and the new control flow |
| ⚡ | [**web-performance**](skills/performance/web-performance/SKILL.md) | A web app feels slow | Measures before and after every optimization |

### Subagents

| | Agent | Launched by | What it does |
|---|---|---|---|
| 🔨 | [**implementer**](roles/implementer.md) | `delegate`, once per stage | Builds one stage from its task file using `tdd` and `code-design`, touching only the files the task lists |
| 🔍 | [**verifier**](roles/verifier.md) | You, when you ask for a verification, or `delegate` | Checks a finished change against its criteria from empty context, tries the cases no test covers, reads who depends on what changed, and changes nothing. Carries `review-change` and runs on your session's model |

## 🧭 Two ways to work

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

The implementer requests low reasoning effort. The verifier uses your Codex subagent defaults. Both inherit the session model unless you configure a subagent model. To override the effort for one project, add this line to its `AGENTS.md`:

```text
For ai-factory, use medium reasoning effort for the implementer.
```

</details>

### Which one?

| | Hands-on | Delegate |
|---|---|---|
| **You** | Follow the work as it happens | Take part in the analysis, then review at checkpoints |
| **Good for** | A limited quota, quick changes | Order and traceability, work that spans sessions |
| **Cost** | Baseline | About 2.3 times on a task that fits one session, about twice on a large one |
| **Quality** | Baseline | The same: equal results on hidden tests and seeded errors |
| **Main session** | Measured on Sonnet and Opus | Your strongest model. Every figure here was measured with Opus |

## 📊 How we know it works

Instructions that read well don't always change what an agent does, so every piece is tested. Each task runs several times, with the piece and without it.

| Piece | Without it | With it |
|---|---|---|
| `ask-me`, on two vague requests | Its first description triggered in 1 of 10 runs | 10 of 10 after rewording, and it stays out of a rename and a question |
| `tdd`, on two small coding tasks | No tests in 10 of 10 runs | Tests in 10 of 10 |
| `code-design`, a webhook nobody said could be redelivered | Deduplicated in 1 of 10 | 10 of 10 |
| `init-project`, on `/init` | `AGENTS.md` with `CLAUDE.md` linked in 0 of 9 | 9 of 9 |
| `angular-conventions`, on review | `effect()`, `@empty` and `inject()` in 0 of 3 | 3 of 3 |

The `verifier` has no "without" side, so it is tested on its own. Given a change with an error hidden under a green test suite, it failed the change in 3 of 3 runs and named the broken criterion. Given the correct change it passed it in 3 of 3, and it left the working tree untouched every time. A new endpoint whose response shape broke its sibling endpoints and their client was caught in 3 of 3 runs with `review-change`. Without it the verifier missed it in 3 of 3 runs and caught it in 3 of 3 later ones, so that gain is not proven.

Three things are measured in every run.

- **Quality.** A judge model checks the assertions. Shell commands check what a command can decide, such as hidden tests the agent never saw and seeded errors its tests should catch.
- **Activation.** Did the agent pick up the skill when it should, and leave it alone when it shouldn't?
- **Efficiency.** Turns, tool calls, tokens, cache use, peak context and cost.

### What we don't know yet

- Few runs separate clearly, so a real project may behave differently. The skills were also tried on five tasks in real projects.
- `web-performance` has no numbers. Its work is measuring in a browser before and after each change, which these runs cannot check.
- When its task leaves a behaviour open, the `implementer` chooses the simplest option and declares it, and `delegate` judges it before the commit. It declared the one open choice in 18 of 18 runs of a small task, which says little about a large one, and left it without a test in 4. The analysis before the plan is what catches these gaps first, in 3 of 3 runs.
- The `verifier` and `review-change` are measured on small changes only, and `review-change` invoked on its own, outside `delegate`, is not yet tried in a real session.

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

Results land in `evals/workspace/iteration-N/`. The runner's options and gotchas are in [AGENTS.md](AGENTS.md).

</details>

## 🧱 Principles

- **One skill, one problem.** If it needs an "and" to explain, it's two skills.
- **Short.** The goal and the constraints, not steps a good model already knows.
- **Discovered, not summoned.** A skill's description should get it used at the right moment, without anyone asking. `delegate` and `tune` are the exceptions, because you choose when to work that way and when to read the log. `review-change` opens only when you ask for a review.
- **Measured, or removed.** A piece stays only if the numbers show it helps, or if its work cannot be measured here and that is said.

## 📚 Go deeper

| | |
|---|---|
| [docs/brief.md](docs/brief.md) | What is built: goals, modes and phases |
| [docs/decisions/](docs/decisions/) | Each decision of the kit, with its reason |
| [docs/measurements.md](docs/measurements.md) | Every measured result |
| [PLAN.md](PLAN.md) | The next steps |
| [docs/ideas.md](docs/ideas.md) | Ideas waiting for a condition |
| [AGENTS.md](AGENTS.md) | How the repo is laid out and how to run the evals |

## 🙏 Credits

The interview approach owes a lot to [Matt Pocock's skills](https://github.com/mattpocock/skills) and to [skill-factory](https://github.com/eferro/skill-factory) by eferro.

## License

[MIT](LICENSE)
