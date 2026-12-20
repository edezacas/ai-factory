# Only a failed gate or scope check counts as a failed round, and two need the user's answer

Only checks run to close the stage count. After two failed rounds, the stage cannot be closed until the user's answer is given. A recorded answer or a committed close starts a new count. Corrections requested by the user or the main session, standalone checks and configuration errors do not count. A passing scope check does not start a new count, because the commit can still be rejected or interrupted, and that would allow another attempt without the user's answer.

**Reason:** not stated
