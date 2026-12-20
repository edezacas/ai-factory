# A correction keeps the pending checkpoint and its whole review range

**Reason:** The user can request a correction to any task in the range. Letting that task choose the next step could skip approval or exclude earlier changes from review and rollback.
