# A script writes the progress of a work, from the plan, git and the notes of the main session

The main session passes only what a script cannot know, which is each decision with who took it, the chosen behaviour with who accepted it, and what is left to test.

**Reason:** every call of the main session reads its whole context again, so it should not write or look up what the plan and git already say. A fixed form also lets another session resume.
**Cost:** a note can only be added. Taking one out, such as a pending test that a later stage covers, needs an edit by hand in its own commit.
**Rejected:**
- A separate machine-readable state file. It would repeat what the plan, git and the log hold, and could disagree with them.
