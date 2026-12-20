# Only a failed gate or scope check counts as a failed round, and two need the user's answer

Only checks run to close the stage count. After two failed rounds, the stage cannot be closed until the user's answer is given. A recorded answer or a committed close starts a new count. Corrections requested by the user or the main session, standalone checks and configuration errors do not count.

**Reason:** A passing scope check can still be followed by a rejected or interrupted commit. Resetting the count there would allow another attempt without the user's answer.
