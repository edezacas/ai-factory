# A settled decision quotes the words of the user or the project file that settle it

**Reason:** In a live run the agent invented a rounding rule and cited `PRICING.md`, which says nothing about rounding. The script accepted it because the file exists. The code was written and committed before the user was asked. In another, the coordinator saved as the user's answer a sentence that the user never wrote. Having to copy the exact words shows the agent that there are none, before any task starts.
**Cost:** Each decision needs a passage copied from the committed file or from the user's messages, which have to be saved whole. The script cannot see the conversation, so it trusts the coordinator to copy those messages faithfully. A real quote that does not settle the question still passes the script, and only the verifier can catch it.
**Rejected:** Relying on the verifier alone, which did catch the invented rule but only after an implementation, a commit and a spent attempt.
