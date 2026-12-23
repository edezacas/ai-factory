# A job works on one task at a time

**Reason:** Every task shares the job's worktree, so each check already runs on the combined change. Work in parallel needs a second full check per task, its own dependency install and a transfer of changes between checkouts that can fail on its own.
**Cost:** Independent tasks wait for each other.
**Rejected:** Running independent tasks at once in isolated worktrees. No run with a real client showed that the time saved pays for that.
