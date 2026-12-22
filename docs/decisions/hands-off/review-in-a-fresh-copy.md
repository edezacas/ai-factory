# The final review runs on a fresh copy of the commit with its dependencies installed from scratch

**Reason:** The job's worktree can hold ignored files that the commit lacks, so checks there can approve a change that fails for everyone else. The verifier also gets a place of its own, where nothing it does reaches the work.
**Cost:** Every review waits for the installation, which may need network access.
**Rejected:** Copying installed dependency folders from the job's worktree. It is faster but can hide a dependency that was installed by hand and never declared.
