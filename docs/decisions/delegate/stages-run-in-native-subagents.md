# Each stage runs in a subagent of the client, not in a separate headless process

**Reason:** a long stage exceeds the time limit of a foreground shell call, commands are denied when nobody is there to approve them, and a separate process does not start with a smaller context.
**Rejected:** launching the client's command line without an interface for each stage.
