# The verifier's packet and its verdict travel in files

**Reason:** In live runs the main session retyped both. It added a check that the verifier never wrote to one verdict, and it summarized a packet and left out its revision. The instructions already said to forward them unchanged. With files, the script writes the packet, the verifier writes the verdict and the main session passes only paths.
**Cost:** The verifier needs write access next to the job worktree and read access to the private job directory. The script cannot prove who wrote the verdict, so a main session that wants to forge one still can.
**Rejected:** Repeating the instruction to forward the JSON unchanged, which had already failed.
