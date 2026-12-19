# The implementer reports how each new test failed before the code

**Reason:** asking for the test before the code was not enough. Workers wrote both and ran them once, so nobody knew whether the test could catch a mistake. Having to report the failing run made them do it every time when measured, and the main session can see when it is missing.
**Cost:** about two more seconds and 5 % more spending on a small stage. Measured on one task with Claude Code only.
