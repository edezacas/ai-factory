# Plans and task files are Markdown, with the stage table as the only part of the plan a script reads

**Reason:** people and agents read them, and they hold prose and code that a data format would make harder to write.
**Cost:** a badly formed table stops the stage from closing until it is corrected.
**Rejected:**
- A separate data file with the stages. It is easier for a script to read, but it would have to be kept in agreement with the plan. Real failures of the table would reopen it.
