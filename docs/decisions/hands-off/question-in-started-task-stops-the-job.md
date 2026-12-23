# A question in a started task stops the rest of the job until the user answers

**Reason:** The unfinished edits occupy the only worktree, and leaving them there keeps the work without moving code around. A question found while planning has no edits to protect, so it holds only its task and those that depend on it.
**Cost:** Independent tasks wait for the answer too.
**Rejected:** Setting the edits aside as a patch and applying them later, which can conflict with the work done meanwhile. Discarding them and starting the task again, which pays for the same work twice.
