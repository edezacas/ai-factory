# The main session keeps the whole conversation through every stage

**Reason:** its analysis and the discussion with the user are what let it judge each implementer's report.
**Cost:** every later call rereads them. In one real work a fresh session would have saved about half of it.
**Rejected:** a fresh session per stage. The user can still clear the session once the plan is committed, because the work resumes from its progress file.
