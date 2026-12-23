# The reply of the user renews the attempts of an exhausted job

**Reason:** Three failures across the whole job stop an agent that repeats a wrong fix, but the stop was final. Going on meant a new job from the old branch, without the spec, the decisions and the uncommitted edits. Long jobs, where the workflow helps most, are the most likely to reach it. `continue` takes the reply of the user, restores the three attempts and leaves everything else as it was.
**Cost:** The script cannot prove that the words are the user's, as with any other request or decision.
**Rejected:** Counting the attempts for each task, which lets a job with many tasks fail many times before anyone looks, and still ends in the same dead stop. A higher limit, which only delays it.
