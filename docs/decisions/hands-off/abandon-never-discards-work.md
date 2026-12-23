# Abandoning a job removes its folder and never its only copy of the work

**Reason:** Each job leaves a worktree beside the user's project, and nothing removed them. `abandon` deletes the worktree, the review copy and the private state. It refuses while the worktree has uncommitted changes. It deletes the branch only when another branch, a remote branch or a tag already holds its commits, and otherwise keeps it and says so.
**Cost:** A squash merge leaves the branch behind, because Git cannot tell that its commits were merged. The user deletes such a branch by hand. Files that Git ignores go with the folder, so a local configuration written there is lost.
**Rejected:** An option to discard changes and commits, which would let an agent destroy work with one word. Removing the job after a merge without being asked, because the user may still want to resume it.
