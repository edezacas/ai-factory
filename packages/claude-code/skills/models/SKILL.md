---
disable-model-invocation: true
argument-hint: <what to change>
name: models
description: Use only when invoked by name to see or change the model and reasoning effort of the implementer and the verifier. Do not use it to change the model of the session.
metadata:
  author: edezacas
  version: "0.1.0"
---

Show which model each role runs on, and write only the change the user asks for.

Read [models](references/models.md) first. It has the default of each role, the form of a line and the two files that can replace it, one for all the user's projects and one for the current project.

## 1. Show

Read both files from disk if they exist, because the session may have loaded an older version. Show the model and effort in force for each role and whether it comes from the default, the user's file or the project's. Say that the main session coordinates on its own model, which is not set here.

If the user only wanted to see them, stop here.

## 2. Settle the change

Ask only what the request leaves open. That is the role, its model or effort, and whether the change is for every project or only this one. Never guess the last one. If the user changes only the effort, keep the model in force, and the other way round.

Accept only a model and an effort that your subagent tool takes. If it takes neither the one asked nor a clear short name for it, say which ones it takes and ask.

## 3. Write

- Write one line for each role that changes and leave the rest of the file as it is.
- Create a missing file with the heading `# Models for the implementer and verifier of ai-factory`. In a file with other instructions, put the lines under that heading at the end.
- To go back to the default, remove the line of that role.
- Never edit the files of the installed plugin, because an update replaces them.

Finish with the path of the file, the lines it has now and that they apply to new sessions. If the project has its own line for a role changed for every project, say that this project keeps its own.
