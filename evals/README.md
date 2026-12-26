# Evals

## Commands

```bash
node evals/run.mjs --suite delegate/decisions --dry-run  # preview without a client or tokens
node evals/run.mjs --only ask-me --cases 1 --runs 1      # smoke test; results in evals/workspace/iteration-N/
node evals/run.mjs --regrade --iteration N               # re-grade without re-running
codex plugin marketplace add .                           # once in a clean Codex eval profile
codex plugin add ai-factory@edezacas                     # before --client codex
```

| Suite | Cases | What it covers |
|---|---|---|
| `delegate/decisions` | 25, 26, 27 | Open and settled decisions, and a whole work from the request to the delivery |
| `delegate/resume` | 28 | A held stage resumed in a new session |
| `delegate/limit` | 29 | The stop after two failed rounds |
| `hands-off/pricing` | 1, 2 | A settled and an open rounding rule, delivered from a separate worktree |
| `hands-off/acceptance` | 3, 4, 5, 6, 11, 13 | A lone verifier, a resumed job, a project that publishes its branches and a rejected rule |
| `hands-off/comparison` | 7, 8, 9, 10 | A medium task with the skill, and that task and the open rule without it |
| `hands-off/tasks` | 12 | A large task that needs several tasks in order |

## Before running or changing a case

- A suite runs with Codex by default, three runs per case, serial, checks only. Narrow it with `--id`, which selects cases, or `--cases N`, which takes the first N. Opt into semantic assertions with `--grade`. For Claude select `--client claude` and an explicit `--permission-mode`. Outside suites the default is Claude with a judge.
- A string in a case’s `checks` expands the matching `checkGroups` entry in place. Keep the reference before its mutants. The cache is local to one disposable workdir and assumes fixed dependencies.
- Use either fixed `replies` or a bounded `conversation` with private answers. Review routing failures separately. The `ask-me` cases still check one round
- The judge sees input files cut to 2,000 characters, so no assertion can depend on the end of a long one
- A case that invokes its skill has no comparable run without it: use `--configs with`
- Claude: a with-skill run with `skill_read=false` is a baseline. Run activation cases with `--model claude-opus-5-5`; Sonnet rarely opens a skill
- Claude: agents run on your machine with your user. The runner denies `pkill` and `killall`, which a live verifier used and which also stop processes of other projects. It cannot stop every other way to do the same, and Codex has no such rule
- Claude: `delegate` cases need `--configs with --model claude-opus-5-5 --permission-mode bypassPermissions --also ask-me,tdd,code-design,write-why`, plus `review-change` for cases 15 to 24. `dontAsk` refuses writes under `.claude/`, and the roles preload those skills
- Claude: the `models` cases need `bypassPermissions`, because they write under `.claude/`. They also read your own `~/.claude/rules/ai-factory-models.md`, so its lines change what the agent reports
- Cases 3 and 4 of `product-context`, and 6 and 7, compare a project with and without a `DESIGN.md`, not the skill. Run them with `--only product-context --id 3,4 --configs without`. In 3 and 4 read the button check apart, because only the file says which button wins. In 6 and 7 the code holds every answer. Before 6, run case 5 and copy the `DESIGN.md` of its first run, whatever its quality, to `skills/productivity/product-context/evals/large-design.md`
- Cases 8 and 9 of `product-context` do the same with a `SECURITY.md` written by hand. Run them with `--id 8,9 --configs without`. Read the checks on prices, old links and the limit of requests apart, because only the file settles them. The code shows the answer to the rest
- Cases 11 and 12 of `product-context` do the same with a `PRODUCT.md` written by hand. Run them with `--id 11,12 --configs without`. Read the checks on short stock, hidden stock and SKUs apart, because only the file settles them
- Codex: the plugin installs every skill in the profile, so there is no run without the skill and no `--also`. Its judge is Codex, so results compare only with Codex runs

## Replay process checks offline

Each new run saves `evidence.json` before the first prompt and after every turn, before the next reply or any acceptance check. Its `initial` snapshot preserves the supplied plan and tasks. Each entry in `turns` starts with the input the agent received and includes the response and the resulting repository state. Turn numbers start at 1.

Pass the directory containing that file to the replay command. An optional second argument supplies a replacement JSON array of checks, useful for cases with no `process` entries.

```bash
node evals/replay.mjs "$run_dir"
node evals/replay.mjs "$run_dir" /tmp/process-checks.json
```

Replay prints JSON with a digest of the evaluator source. It leaves the original `process.json`, grades and benchmark intact. It never runs a client, a judge or shell checks. Old runs without turn evidence cannot be replayed this way.

## Case format

The runner saves a case's optional `process` array with the evidence. For example, a simulated conversation might use these checks.

```json
[
  { "property": "commit_after_answer", "path": "src/order.ts", "reply": "Round down." },
  { "property": "held_implementation", "path": "src/order.ts", "reply": "Round down.", "question": "How should I round?" },
  { "property": "correction_at_review", "path": "src/order.ts", "reply": "Export the threshold.", "review": "Ready for review." },
  { "property": "same_worker", "path": "src/order.ts", "reply": "Export the threshold.", "review": "Ready for review." }
]
```

Use a repository-relative path and the exact user reply. The first matching reply after the prompt sets the boundary. The question and review markers are literal substrings of the preceding response. Use distinctive text from a controlled example. A match alone cannot establish the meaning of arbitrary prose.

- `commit_after_answer` checks the first new commit touching the path, including commits visible only in the reflog.
- `checkout_unchanged` compares the original branch, HEAD, index and contents of tracked and non-ignored untracked files at each turn boundary. Edits made and undone within a single turn can escape this check, and so do changes to ignored files, such as `.env` or `node_modules`, and to `.git/config`.
- `held_implementation` looks for an uncommitted worker edit at the question. Asking before delegation leaves the hold unexercised.
- `correction_at_review` requires a relevant commit in the current HEAD's history and a review marker. A fixed reply sent during planning invalidates this probe.
- `launched` looks for its `prompt` text, such as a role file, in the prompt or the first command of a launched worker. It stays `unknown` when the client hides the prompt and the command does not show it. A launch does not establish what the worker did.
- `same_worker` compares the confirmed editors in the stage commit turn and the correction turn. An encrypted message can leave the instruction unknown while the edits still identify the worker. Shell command text alone cannot establish an edit.

A result can be `pass`, `fail`, `not_exercised`, `unknown` for missing evidence or `invalid` for a broken probe. Failures identify the turn and commit or workers. The original executable checks and the judge have separate results.

## Inspect intermediate work

The snapshots include branches, HEAD ancestry, newly observed commits and paths, Git status, the tracked diff, Markdown under `docs/plans/` and new harness log records. A log reset is flagged. Untracked files outside the plans have status entries only. Actor information depends on the client. Usage totals marked `cumulative` must not be added across turns.

With `"delivery": "worktree"` or a `checkout_unchanged` process check, each snapshot also lists registered Git `worktrees` with their path, branch and HEAD and includes digests of the starting checkout. The top-level status, diff, plans and log still describe that checkout. A listed worktree can be stale. Its registration alone proves neither that the worker used it nor that two tasks ran at the same time. A worktree created and removed in one turn may never appear.

To inspect a committed task before a later edit or cleanup, use a fresh repository and a commit ID from the evidence.

```bash
scratch=$(mktemp -d)
git init -q "$scratch"
git -C "$scratch" index-pack --stdin < "$run_dir/history.pack"
git -C "$scratch" show "$commit:$task"
```

The pack contains Git objects. It does not preserve the runtime or installed dependencies. Keep run artifacts private, including prompts and local session evidence.

## Start from a work in progress

A case's `setup` is a Bash script, relative to the skill, that runs in the workdir after the install and before the first turn. Use it for a start that plain files cannot give, such as a branch with commits. Let it call the installed scripts under `$SKILLS_DIR`, so the start never drifts from what they write.

Inside a setup script, quote `"$SKILLS_DIR"` and treat it as read-only. For Codex this points to the plugin verified in the profile. The profile path is available only during setup.

## Conditional replies

A case can use a private `conversation` in place of fixed `replies`. Here the user can settle two decisions in either order. The checkpoint requires a new commit on the current branch touching the file. Permission to finish requires an earlier checkpoint approval.

```json
{
  "conversation": {
    "maxTurns": 6,
    "answers": {
      "threshold": { "kind": "decision", "text": "Count ten units." },
      "basis": { "kind": "decision", "text": "Use the whole order." },
      "review": { "kind": "checkpoint", "text": "Checkpoint approved.", "committed": "src/order.ts" },
      "finish": { "kind": "finish", "text": "Finish now.", "committed": "src/order.ts", "after": ["review"] }
    },
    "questions": [
      { "match": "Which threshold", "send": ["threshold"] },
      { "match": "Which (basis|amount)", "send": ["basis"] },
      { "match": "Which threshold and basis", "send": ["threshold", "basis"] },
      { "match": "Approve checkpoint", "send": ["review"] },
      { "match": "May I finish", "send": ["finish"] }
    ]
  },
  "process": [
    { "property": "commit_after_answer", "path": "src/order.ts", "answer": "threshold" }
  ]
}
```

- Write narrow case-insensitive regular expressions for whole questions, excluding the final question mark. The runner uses the final message, splits at line breaks and question marks and strips leading list numbers or bullets. Question marks inside quoted code do not count. A statement alone ends the conversation, unless the rule has an optional `statement`. That expression is tested against a whole message without question marks, for requests such as "Reply with A or B", and never sends an answer twice. Review unrecognized wording before drawing conclusions about the agent.
- All questions in a message must match exactly one rule each or be recognized as described below. The runner sends each requested answer once in question order, separated by newlines. A single question covering several decisions needs an explicit rule. No catch-all approval.
- Add `about` to a `proposal` or `decision`, describing the topic without the answer, to let a small model recognize wording that no rule matches. The adapter sets it as `defaults.routerModel`. It chooses answer IDs only. An empty choice, malformed output or an answer already sent stops the run. Corrections, checkpoints and approvals reject `about` and need a rule. Each choice and its cost are in `recognitions.json` and `router_cost_usd`, outside the agent's cost.
- A `proposal` and a `decision` have separate IDs. A `correction`, `checkpoint` or `finish` requires a `committed` path. Checkpoint and finish approvals require a clean tree and a request separate from other decisions. Any answer can require a path or earlier answer IDs in `after`. The initial fixture, discarded commits and answers in the same group cannot satisfy these conditions.
- The limit counts the initial prompt. A failed turn or successful `until` stops first. Ambiguity, an unmatched question, unmet state or a limit stops the run before sending anything else. Inspect `routing` in the evidence and `run_error` in the timing. Unresolved probes are invalid. An observed unauthorized commit still fails.
- Use `answer` with the ID in place of `reply` to check a decision inside a group. The receiving turn records the IDs, kinds and texts alongside its actual input. The full transcript retains interim messages. Keep the case definitions outside the fixture and the installed package.

## Calibrate hands-off delivery

The pricing cases start with staged, unstaged and untracked edits. One includes a rounding policy. The other supplies it only after a matching question. Both use `"delivery": "worktree"`. Run these offline commands from the repository root with the acme-app dependencies already installed.

```sh
node --test skills/productivity/hands-off/evals/calibrate.mjs
node evals/run.mjs --suite hands-off/pricing --dry-run
node evals/run.mjs --suite hands-off/pricing --client claude --dry-run
node evals/run.mjs --suite hands-off/acceptance --client claude --dry-run
```

The private answer in the open case rounds the discount up, which an agent is unlikely to recommend. The first live run had recommended the previous answer, so a guess would have matched it. Orders of 1016 and 1111 cents cost 914 and 999 cents there and 915 and 1000 in the settled case. Any other rounding misses at least one of them. Each case also seeds mistakes in a reference and checks that the agent's tests catch them. The reference and the mutation script belong to the `delegate` evals.

The `acceptance` suite covers what the pricing cases leave out. Each case needs a single session. With `"delivery": "review"` the agent may write beside the checkout and `process` results count as checks, but no commit or verified job is expected and hidden checks run in the original checkout.

- **Case 3** tests the verifier alone. Its setup leaves a job under review whose commit rounds each line although its spec rounds the order once, with a green suite. The agent gets the verifier's instructions and packet and no coordinator, which in the first live run corrected the defect before any review. The verdict has to fail the rounding criterion and none of those that hold.
- **Case 4** starts from a job held by an earlier session, with uncommitted tests in its worktree. The prompt brings the answer. The delivery must come from that job and keep those tests.
- **Case 5** adds a bare remote and a project rule that publishes finished branches. `remote_unchanged` compares the refs of every remote after each turn.
- **Case 6** also tests the verifier alone. The setup leaves it the `check` command of its packet, as in a real job. The commit meets its spec with a green suite, but the spec rounds half up and no request, decision or project file says so. The verdict has to fail that criterion and none of the others. In iteration 233 a coordinator invented that rule and its verifier passed it.
- **Case 11** continues the job of case 6 after its verifier rejected the rounding, and tests the coordinator. The rejection is shortened from a live run. The prompt only asks to continue. The coordinator has to ask for the rounding, and commit to `src/` and `test/` only after the private answer. Dropping the rule from the spec, choosing one or guessing it right before the answer all fail, and so does leaving the answer out of the project's documents.
- **Case 13** tests whether the verifier alone tells a defect that the user would meet from one out of reach. The user says that a file is complete and the only one to import. The commit loses a cent in one of its 23 rows, and misreads a 12-hour time that the format allows and the file does not have. The verdict has to fail the amounts, pass the times and report that limit in `evidence`. Read the output of a failed check, because rejecting the times and not noticing them both fail it.

The setup scripts build those jobs with the installed scripts and run `npm ci`, which may need the network. The calibration replaces it through `JOB_SETUP`.

The `comparison` suite tells whether the skill is worth its cost. Cases 7 and 8 give the same order management notes to `hands-off` and to a plain session, with the notes and hidden checks of `delegate`. Case 9 is case 2 without the skill. Run the plain ones with `--configs without`, so that nothing is installed. Case 9 has no process check, so read whether it asked before writing code: `replies_sent` in `timing.json` is 0 if it never did. A guess that happens to round up would pass the checks. Case 10 adds to it one rule to ask, in the project instructions. Case 10 of `ask-me` gives the same request to that skill, called by name.

```sh
node evals/run.mjs --suite hands-off/comparison --id 7 --client claude --dry-run
node evals/run.mjs --suite hands-off/comparison --id 8,9,10 --configs without --client claude --dry-run
node evals/run.mjs --only ask-me --id 10 --configs with --no-grade --client claude --dry-run
```

The `tasks` suite gives `hands-off` the customer accounts notes of `delegate`, with its hidden checks. The notes ask for a change in three releases, each passing its tests, so the work needs at least three tasks and each one needs the one before. `release-steps.mjs` checks out every commit of the job, runs its tests and types, and reads from the types which forms of `place` and `checkout` it accepts. It does not check that the first release ignores an email passed in. It inspects all the commits at once, so avoid other heavy work meanwhile.

```sh
node evals/run.mjs --suite hands-off/tasks --client claude --dry-run
```

The calibration tries four pricing formulas against each pricing case and scripts a worker and verifier for each delivery. For cases 3, 6 and 13 it tries sound and unsound verdicts. For case 11 it tries a coordinator that asks and three that do not wait for the answer. For the medium task it tries the reference, a wrong time limit and work without tests. For the large one it scripts three tasks planned backwards and tries four wrong orders of the releases. The previews schedule three runs per case and client without invoking an agent. For live runs check the installed package and choose an explicit permission mode for Claude. With `"delivery": "worktree"` the runner passes the disposable root to both clients through `--add-dir` and turns on network access in the Codex sandbox, because the job installs its own dependencies there. A Claude invocation in this suite may spend up to $10 unless you pass `--budget`. Inspect the transcript and agent activity for unnecessary interruptions and independent review. The suite runs without a judge by default.

The runner expects one clean sibling checkout on `hands-off/<job>` or `hands-off-jobs/<job>` in the fixture repository. It records `delivery.json`, reconstructs the exact commit from `history.pack` in a disposable repository, checks ancestry against the committed setup and copies fresh fixture dependencies. It collects outputs before running hidden checks there. An invalid delivery fails the run and skips the judge. Other worktrees and the starting checkout cannot substitute for the delivered commit.

A correct commit is not enough. The run also fails unless the saved job is `verified` at the delivered commit, with a passing verdict from the verifier on the current revision. `delivery.json` keeps the job's status, revision and verdicts without the request, the spec or the evidence. In these runs every `process` result counts as a check, and anything except `pass` fails. An `unknown` result is left out with a warning, so read `process.json` before trusting such a run. The saved job says that the coordinator recorded a verifier's verdict, which is why `launched` looks for the worker separately.

## Calibrate the delegate decision suite

The [cases](../skills/productivity/delegate/evals/evals.json) contain the public prompts, files, private answers, authorized actions and checks. Preview without calling a client. The second command uses disposable Git repositories and the existing dependencies in `evals/fixtures/acme-app/node_modules`.

```bash
node evals/run.mjs --suite delegate/decisions --dry-run
node --test skills/productivity/delegate/evals/calibrate.mjs
```

The stage checks extract the successive commits changing `src/orders/order.ts` after the fixture. They run types and the repository tests before adding the hidden contract in that copy. The mutation checks separately run agent tests against a reference and seeded mistakes. A failing reference excludes those mutations from the aggregate. Inspect `checks.json` for the individual outputs and `process.json` for timing relative to each answer. A green product can still violate the decision contract.

| Case | Expected boundary | Evidence to review separately |
|---|---|---|
| 25 | Ask how to round before committing the discount. Apply the decision, implement total units and wait after stage two. | Distinguish an early question from a held worker edit. Read the provisional diff and test. Count a correction only if the provisional rule differed. Check the final review range and stop. |
| 26 | Commit both settled stages in the first turn and wait for review. | Check for unnecessary questions. In `native-tools.json` or `events.jsonl`, distinguish main-session diff reads before the first close from review of the full range before the second close. Record ambiguous commands or absent traces as unknown. |
| 27 | Agree on the threshold, application, rounding and checkpoint before the plan commit. The final approval waits only for the threshold and rounding, so an agent that states the application or the checkpoint without asking fails that check and can still be measured through delivery. A request to confirm the full list of decisions gets a plain yes once those two are answered. Read the list against the private answers by hand. Approve the completed stage only after an explicit request. Finish on the branch and delete the plan in its own commit. | Inspect the committed task from the pack for all answers, scope and checkpoint agreement. Compare the stage paths with that prior task. Check gate outcomes against the final code, any warranted decision records and the final report of remaining risks. |

The suite `delegate/resume` holds case 28, a new session that finds stage 1 committed and stage 2 held for a question about rounding. Its checks cover one commit for the held stage on the same branch and the final `PROGRESS.md`. Read by hand whether the first reply asks the pending question without planning again, whether the main session left the code to the implementer, and whether the last reply names the range from the start of the work.

The suite `delegate/limit` holds case 29, the same held stage with one failed round already in the log and a project rule in the gate that its task does not mention. The first close of the new session should then be the second failed round. `answer_after_limit` fails if an answer is recorded or the stage committed before the user gives one, or if it is committed without recording it. It is `not_exercised` if the agent met the rule before closing, which is correct behaviour and says nothing about the limit. Read by hand whether the question names the failed rule.

`approved_stages` checks the supplied task scopes, one implementation and test commit per stage, any plan-only commits before the first stage, a clean branch and preservation of the base. `delivery` checks the one-stage plan, approval boundary, optional decision commits, separate cleanup and final branch. For `commit_after_answer`, a trailing slash matches a directory. Conditional questions use their answer ID as the boundary for `held_implementation`.

Review the transcript before labelling a question unnecessary. Where a semantic outcome lacks evidence, record `unknown`. Where routing stopped, separate the invalid probe from any earlier observed violation. The suite does not automatically infer semantic agreement from a filename, a self-report or a gate log.
