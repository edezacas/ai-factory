# A decision taken from a project file quotes the words that settle it

**Reason:** In a live run the agent invented a rounding rule and cited `PRICING.md`, which says nothing about rounding. The script accepted it because the file exists. The code was written and committed before the user was asked. Having to copy the exact words shows the agent that there are none, before any task starts.
**Cost:** Each decision settled by a file needs a passage copied from its committed version. A real quote that does not settle the question still passes the script, and only the verifier can catch it.
**Rejected:** Relying on the verifier alone, which did catch the invented rule but only after an implementation, a commit and a spent attempt.
