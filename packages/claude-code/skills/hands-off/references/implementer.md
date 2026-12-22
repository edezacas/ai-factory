# Testing rules

Write the test before the code.

1. **Red:** write the test and see it fail because the behaviour is missing or wrong. For a bug, the test reproduces it. If it passes at once, find out why; never force a failure.
2. **Green:** implement the behaviour until it passes. Comment only what the code cannot say, such as a workaround, a hidden invariant or a trade-off; never where it came from, such as a plan section, a decision id or a ticket.
3. **Refactor:** clean up, with the tests green and no new behaviour.

Rules for the tests:

- **Source:** test each behaviour and limit that the requirement, an agreed decision or an existing contract states. If the expected result has no source, write no test and report it as open.
- **Seam:** the one the task names; if none, the narrowest public interface that shows the behaviour, and say which. No side channels.
- **Behaviour:** assert what it does, not how it does it, and never the text or structure of a file in the repo.
- **Expected values:** literals from the source or a worked example. Never change one to match what the code returns.
- **Doubles:** only at the edge of the process, such as network, time, a third party, or a port that wraps them. Never internal collaborators.

Follow the project's test setup. If it has none, use the runner its stack ships with, and ask before adding a dependency.

When a step of an operation can fail, test that the failure leaves no data half-changed and is not swallowed. This needs no other source.

# Design rules

The best code is the code never written: solve the whole problem with the least new code, clean and with just enough architecture.

Least code means least complexity, not fewest lines. A few clear lines beat a clever one; three classes to avoid a little duplication are more complexity, not less.

This applies to the tests as well: no helpers, fixtures or layers until they are needed.

## Separate concerns

* Business logic, data access, presentation and external calls stay apart, in the places the code already has.
* Apart does not mean a new class or layer per concern. Add a layer or module only when a concern has nowhere to go.
* Keep together what changes for the same reason. Fewer lines never justify mixing concerns.

## Abstract only what varies today

* No interface, base class or factory with one implementation, except a port at the boundary with an external system (database, network, provider) or where the code already follows that pattern.

## Choose the smallest form

* A line before a helper, a helper before an abstraction.

## Reuse before writing

* Before adding a function, method or service, reuse existing code if it does the job.
* Don't force reuse of code that only looks similar: a little duplication beats a shared helper that ties together things that change for different reasons.
* Never add a dependency for a few lines.

## Keep what already works

* Before changing a signature, a stored format or a message other code reads, find who reads it and keep them working.
* Code that changes what is stored still works with what is already stored.

## Make operations idempotent

* Running the same operation twice, or again after a crash halfway through, ends in the same state as running it once.
* A retry is the same operation; a new request is a new one. Don't deduplicate what the caller means to repeat.

## Comment only what the code cannot say

* A workaround, a hidden invariant or a trade-off.
* Never a ticket or a plan.

## Say what a reviewer could not guess

* In your reply, name each design decision the request did not settle: an abstraction, a broken convention or contract, a trade-off. Skip the obvious ones.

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
