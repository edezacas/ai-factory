# A job's commits skip the project's Git hooks

**Reason:** What gets committed must be exactly what passed the checks. A hook can reject the commit for its message or rewrite files after the checks ran. The user's own commits still run every hook.
**Cost:** A check that only a hook runs never sees the job's changes unless the project's gate has it too.
**Rejected:** Running the hooks without counting their failures. A hook that reformats files would still leave a commit different from the checked one.
