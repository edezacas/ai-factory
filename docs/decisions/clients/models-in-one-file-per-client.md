# The model of each role is set in one Markdown file per client

`clients/<client>/ai-factory-models.md` holds the defaults, and the build copies it into the dispatch instructions of `delegate` and `hands-off`. The user overrides a role with the same lines in a file of their own.

**Reason:** The user coordinates with one model and may want another to write the code or to review it. One format for the defaults and the overrides leaves a single thing to learn, and a new client brings its own file. The implementer gets a cheaper model or less effort than the verifier, because its task settles the decisions and the verifier is the last check. The user chose the values of each client. The `models` skill shows and writes those lines, because nobody remembers the paths and only an installed skill knows them in any session.
**Cost:** The model is an argument of each launch, so it depends on the coordinator passing it. If `hands-off` forgets it, the worker inherits the session's model without a warning.
**Rejected:** A setup skill like the one of pstack, which also detects models and handles budgets, too much for two roles. Registered agents with a fixed model for `hands-off`, which a standalone install would not have. Editing the file inside the installed plugin, which an update overwrites.
