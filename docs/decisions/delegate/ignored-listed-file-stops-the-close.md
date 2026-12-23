# A stage does not close while Git ignores a file its task lists

**Reason:** The project's checks see the file on disk and pass, but the commit would silently leave it out and fail in any other checkout. The mistake is in the plan or in the ignore rules, not in the work, so it does not count as a failed round.
**Cost:** A local file that should never be committed cannot be on a task's list.
**Rejected:** Adding the file to the commit by force, which could publish a local file with secrets.
