# Each stage commits the checked project files and its progress from a temporary Git index

**Reason:** A project can share a repository with other projects. The user's index can contain unrelated changes, and a rejected or interrupted commit must leave the pending question and the original index intact.
**Cost:** An interruption after Git advances the branch can leave the working tree behind the commit. The next session must reconcile them before it continues.
