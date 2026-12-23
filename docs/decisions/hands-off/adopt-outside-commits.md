# A commit made outside the job joins it and needs another review

**Reason:** A user may fix a detail directly on the job branch. Blocking every command until the commit disappears would force each small change through the workflow. Nobody can tell whether the user or an agent made it, so it never keeps an earlier verdict. The user chose this on 2026-12-22.
**Cost:** Each such commit costs a full review. A stray commit by an agent also joins, and only the review and the report can catch it. While a task is started the commit is refused, because its changes would mix with the unfinished task.
**Rejected:** Refusing every outside commit, which is simpler but makes the user ask the workflow for any touch-up.
