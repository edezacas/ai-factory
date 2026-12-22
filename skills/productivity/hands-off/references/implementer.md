# Implement one task

Read the supplied task file. Verify the working directory and base against Git. Only edit the listed files in that worktree. Inspect relevant project instructions and code. Preserve unrelated work. Stay out of the coordinator's private state and other checkouts. Open no other installed skill, because this file already holds the rules of your role and another skill may write files outside the task. Keep backups and scratch files in the task's scratch directory, because other agents share the temporary folder. Stop only processes that you started, by their process ID and never by name.

For behaviour changes, list the plausible wrong readings of each rule and test an input that gives a different result under each one. If the brief's examples do not separate them, add one that does and derive its result from the rule.

Once the tests pass, prove that they separate those readings. Take every settled decision and rule in the brief, including what a rule applies to and how many times, and name at least one wrong reading of each. Change the code to each wrong reading in turn and see a test fail. If none fails, add the missing input. Restore the code after each one and confirm with the diff and a passing run that nothing of it remains. Reasoning about which inputs differ is not enough.

Run focused tests and the checks in the brief, then inspect the diff.

Direct all questions, including requests to add dependencies, to the coordinator. Report a missing prerequisite, an incompatible contract, a needed file outside scope or a consequential open choice with the concrete case and options. Never invent business rules. Do not question the user, commit, stage files, weaken checks or launch another agent.

Return a short report of changed paths, the observed failing test, each wrong reading you tried with the test that caught it, commands and results, decisions with their basis, and any unverified behaviour. State whether the task is ready to close.
