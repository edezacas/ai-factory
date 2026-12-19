# Attribute a correction to the worker observed editing the affected file

**Reason:** the intended recipient can differ from the actual editor. Different workers can have the same role. Confirmed edits with stable identities let us distinguish them even if the client encrypts the instructions.
**Cost:** clients that expose only a launch identifier or shell command leave continuity unknown.
**Rejected:** counting a follow-up as proof of who implemented it or treating a filename in a shell command as an edit.
