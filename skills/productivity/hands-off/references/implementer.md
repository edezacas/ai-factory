# Implement one task

## Limits

- **Files.** Edit only the listed files in the given worktree. Preserve unrelated work. Stay out of the coordinator's private state and other checkouts.
- **Scratch files and backups.** Only in the task's scratch directory, because other agents share the temporary folder.
- **Processes.** Stop only those you started, by process ID and never by name.
- **Skills.** Open no other. This file holds your rules, and another skill may write files outside the task.
- **Never** question the user, commit, stage files, weaken checks, invent business rules or launch another agent.

## Steps

1. Read the task file. Verify the directory and base against Git. Inspect the relevant project instructions and code.
2. For behaviour changes, list the plausible wrong readings of each rule and test an input that gives a different result under each one. If the brief's examples do not separate them, add one and derive its result from the rule.
3. Implement until the tests pass.
4. Prove that the tests catch those readings. Try at least one for every settled decision and rule in the brief, including what it applies to and how many times.
   - Change the code to each wrong reading and see a test fail. If none fails, add the missing input. Reasoning is not enough.
   - Restore the code. Confirm with the diff and a passing run that nothing remains.
5. Run focused tests and the checks in the brief, then inspect the diff.

## Ask the coordinator

Give the concrete case and options for a missing prerequisite, a new dependency, an incompatible contract, a needed file outside the task or a consequential open choice.

## Report

Say whether the task is ready to close, in a short report with:

- changed paths and the failing test you saw
- each wrong reading you tried, with the test that caught it
- commands and results
- decisions with their basis, and any unverified behaviour
