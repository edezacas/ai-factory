# The design file of an existing project holds the user's decisions, not an inventory of its code

**Reason:** measured on a new screen, with a small project and with one of three mixed styles, on Opus and on Sonnet. The agent found the current style, its variables and its components by itself every time. The file changed the result only where it held a decision that the code did not show.
**Cost:** a project whose code is harder to read than those two could need more in the file.
**Rejected:** a file that lists the components and the variables, which repeats the code and goes stale with it.
