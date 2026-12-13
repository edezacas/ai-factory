# On Codex a fresh default subagent reads its role file from the plugin before starting

The package carries each role with the text of its required skills.

**Reason:** Codex plugins cannot register agents, and this keeps the install to two commands with no writes to the user's profile. Embedding the skills avoids a lookup at run time.
**Cost:** a required skill that gains files of its own needs another way.
