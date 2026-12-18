# A stage is held before its commit only for behaviour the implementer chose, not for its internal decisions

The implementer finishes the stage and declares what it chose that a user, an API caller or the stored data would notice. The main session judges that before the commit, and asks the user when neither the plan nor the conversation answers it. A failed script, a stopped stage or anything left open also holds it. Internal decisions are accepted without reading the diff.

**Reason:** about 85 % of the reports of a month of real work carried some decision, so reading the diff for every one mixed what matters with what does not. Only about one stage in ten had a decision changed afterwards.
**Cost:** a behaviour declared as internal, or not declared, is committed and seen at the next checkpoint at the earliest.
**Rejected:**
- The implementer stopping at any open behaviour. It did so in 4 of 13 runs and two rewordings did not improve it, while the runs that went on did report the choice. It still stops when the choice is hard to undo.
- Holding only what is reported as open, because several choices that mattered were declared as plain decisions.
