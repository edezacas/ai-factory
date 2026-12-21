# ai-factory: next steps

Only the next steps. An item is deleted when it is done.

## [Hands-off](docs/hands-off.md)

Resume from [PROGRESS.md](PROGRESS.md). Use the [implementation spec](docs/hands-off/SPEC.md), the [acceptance cases](docs/hands-off.md#acceptance-cases) and the [review of 2026-12-21](docs/hands-off/REVIEW.md), whose finding IDs the steps below cite. Read [the eval guide](evals/README.md) before changing or running cases. Add each increment's offline tests to `npm test`, rebuild both packages when their inputs change and delete each fixed finding from the review.

The review found one false verification and several dead ends, so the fixes come before any live run. Removing parallel work comes first because it deletes code that several fixes would otherwise touch. The steps after it are in order of impact over effort and each one is small.

### H11 — one task at a time

The user chose on 2026-12-21 to drop parallel work and keep it as an [idea](docs/ideas.md#hands-off) with its condition. It was never observed with a real client, it doubles the gates and the dependency installs, and pstack's own feature playbook gives coupled work to a single owner.

- Every task runs in the job worktree, one after another, and `close` integrates it directly. Remove `serial`, the worker limit, `owner`, `separate`, the `checked` state, `integrate`, `source`, task worktrees and their branches, `resources` and the parts of `cleanup` that only served them.
- Decide with the user what a hold in the middle of a task does, since its edits occupy the job worktree. The recommendation is that it blocks other dispatches until the answer arrives, while a hold raised during planning blocks only its own task and its dependents.
- Delete the offline tests and acceptance cases that only exercised parallel work (overlap, combined regression between tasks, patch conflicts, resource contention) and keep those about isolation from the user's checkout, recovery and holds.
- Update the workflow, the spec, the commands, `SKILL.md`, the README and the brief, and replace the decision on parallel implementation through `write-why`.
- Delete the findings this makes moot from the review, at least M5, L3, the `integrate` part of M4 and the task worktree part of M6.

### H12 — close the false verification

- C1. Reject a listed path that exists but is ignored, so a commit cannot leave out a file the code needs. Add a test where a clone of the verified branch would fail.

### H13 — remove the dead ends

- H1. Choose between blocking `plan` after a failing baseline and recording the failing steps so closes are not charged for them while review still requires them. The second matches the documented intent and costs more. Ask the user.
- H2. Let stdin replace the private harness while the job has no tasks and the project has no `harness.json`.
- H3. Integrate a close whose tree equals its base without a commit, accept a spec-only `correct`, and allow `review` again while head and revision are unchanged.

### H14 — charge only defects

- H4. Commit with `--no-verify` or document that hooks belong in `harness.json`. Give a failed gate its own exit code and charge only that and scope failures. Check the index and other preconditions before the gate. Store the failing step in `failures`.
- Taken from pstack's autonomous run, exhaustion should mean a demonstrated dead end. Say in `SKILL.md` that a repeated failure first tests its premise, and that the report at exhaustion names the premise tested and the failing evidence.

### H15 — what the verifier receives and returns

- H5. Accept verbatim `decisions` in `plan` and `correct`, add an append-only `requests` list and reject unknown keys. As in pstack's decision trail, give each decision its source, either the user's words or the path of the project rule that settled it, so the verifier can tell a settled choice from an invented one.
- M1. Require at least one passing check per criterion and allow extra checks. Tell the coordinator to rerun `review` with a fresh verifier when `verdict` rejects the format, never to edit the JSON.
- M13. Cap repeated `cannot verify`, record who wrote each verdict and report earlier non-pass reviews.
- M14. Store the request verbatim and make a criterion with no source in the request, the decisions or project rules a failing finding.
- Taken from pstack's figure-it-out, add one line to the hands-off `verifier.md`: when a check passes too easily, suspect the way it was observed before trusting the result. Neither that file nor the embedded review criteria say it today.

### H16 — a live eval that cannot pass by construction

- H6. Require a verified `job.json` whose review matches the delivered head, keep the job state without the request in `delivery.json`, count a process failure as a failed check, give case 2 a non-default answer with its own hidden test, and check that a verifier was launched.
- M19. Replace the single implementation commit check with mutants on the agent's tests.
- M16. Pass sibling access and an explicit budget in both eval adapters and document access per client in the README.

### H17 — tests that fail when the checks break

- M20. Add tests for a wrong criterion with the right count, a commit or edit after `verified`, and `review` after `verified`, plus a test for each fix above.

### H18 — build and release

- M8 and M9. Require the exact set of review headings outside code fences and give hands-off its own skill list per role.
- M10 and M11. Read clients from `clients/`, move the standalone dispatch text into each client, and render the implementer's model and effort in the exported `delegate` or document the difference.
- M12. Bump the plugin to 0.26.0 when merging.

### H19 — state robustness

- M3. Adopt a head that descends from the recorded one as a new revision without a verdict, and let `status` report an inconsistent task with its remedy.
- M4. Adopt the job worktree after an interrupted `start`.
- M7. Resolve the main worktree in `start`.

### H10 — live validation

- After H11 to H19, and when live quota is authorized, run both cases of `hands-off/pricing` three times per client using the packages from this branch. Check that the settled case needs no clarification and the open case asks only for rounding before any affected commit. Inspect actual worker and verifier activity as well as hidden checks and checkout preservation.
- Then exercise the remaining [acceptance cases](docs/hands-off.md#acceptance-cases) in live sessions, adding cases for a seeded defect, a resume in a new session and a bare remote that reveals a push. Record missed decisions, unnecessary interruptions, false passes and recovery in [measurements](docs/measurements.md) before comparing cost and elapsed time. Only separated differences count.

### H20 — after the first live batch

- C1 and M2. Run the review gate and the verifier in a detached worktree of the candidate.
- M6, M15, M17 and the low findings. Quiet gates, a job summary in place of the full JSON, `abandon` and a `cleanup` that explains what it keeps, workers told to use no other installed skill, and clearer errors.

## delegate

- As real work arises, record held decisions, corrections, issues first caught at checkpoints and main-session usage after delegation. In projects with `paths`, measure gate time, steps run and failures caught late. Closing runs only the steps whose paths changed, so reconsider that if late failures cost more than it saves. Track send-backs over project rules and running app reviews. Historical context in [measurements.md](docs/measurements.md) includes 141 s per close and 4 send-backs in 11 stages.
- In projects with slow suites, track failed closes caused by regressions missed before reporting, stages reaching two failed rounds and total stage time. Reconsider the full suite before reporting if those failures cost more than the repeated run.
