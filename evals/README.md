# Replay process checks offline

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
- `held_implementation` looks for an uncommitted worker edit at the question. Asking before delegation leaves the hold unexercised.
- `correction_at_review` requires a relevant commit in the current HEAD's history and a review marker. A fixed reply sent during planning invalidates this probe.
- `same_worker` compares the confirmed editors in the stage commit turn and the correction turn. An encrypted message can leave the instruction unknown while the edits still identify the worker. Shell command text alone cannot establish an edit.

A result can be `pass`, `fail`, `not_exercised`, `unknown` for missing evidence or `invalid` for a broken probe. Failures identify the turn and commit or workers. The original executable checks and the judge have separate results.

## Inspect intermediate work

The snapshots include branches, HEAD ancestry, newly observed commits and paths, Git status, the tracked diff, Markdown under `docs/plans/` and new harness log records. A log reset is flagged. Untracked files outside the plans have status entries only. Actor information depends on the client. Usage totals marked `cumulative` must not be added across turns.

To inspect a committed task before a later edit or cleanup, use a fresh repository and a commit ID from the evidence.

```bash
scratch=$(mktemp -d)
git init -q "$scratch"
git -C "$scratch" index-pack --stdin < "$run_dir/history.pack"
git -C "$scratch" show "$commit:$task"
```

The pack contains Git objects. It does not preserve the runtime or installed dependencies. Keep run artifacts private, including prompts and local session evidence.
