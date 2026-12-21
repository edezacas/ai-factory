# Each hands-off job runs in its own Git worktree

**Reason:** The user can keep working in the original checkout while the agent builds and tests a specific revision. Concurrent jobs in the same repository need separate working files and indexes.
**Cost:** Each checkout needs disk space and may need its own dependencies and test environment.
