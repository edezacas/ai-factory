# The verifier is kept from writing by its tools and its text, not by a sandbox

On Claude it has no edit, write or delegation tool, and its text keeps scratch files outside the repo because its shell can still write. On Codex it inherits the parent's sandbox and approvals, so the package does not declare it read-only.

**Reason:** a guarantee would need a separate sandboxed session and a write seen denied.
