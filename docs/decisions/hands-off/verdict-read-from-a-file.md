# The verifier writes its verdict to a file that the script reads

**Reason:** In a live run the main session retyped the verdict and added a check that the verifier never wrote, although the instructions said to forward it unchanged. Reading the file removes the copy.
**Cost:** The verifier needs write access next to the job worktree. The script cannot prove who wrote the file, so a main session that wants to forge a verdict still can.
**Rejected:** Repeating the instruction to forward the JSON unchanged, which had already failed.
