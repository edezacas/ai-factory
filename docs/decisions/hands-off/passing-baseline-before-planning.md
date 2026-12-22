# A job plans nothing until the project's checks pass

**Reason:** A check that already failed would fail again after every task, so the job could never be verified and its attempts would go on a defect it did not cause. Stopping at the start is also the simplest rule.
**Cost:** A broken test unrelated to the request holds the whole job. A request to repair a check that fails in the starting commit cannot be done this way.
**Rejected:** Continuing without charging for the checks that already failed. It gets further, but can finish the work with no way to verify it.
