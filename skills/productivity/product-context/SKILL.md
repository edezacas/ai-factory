---
name: product-context
description: Creates, reviews and updates the files that tell an agent what the code does not say about the product, which are PRODUCT.md, DESIGN.md and SECURITY.md. Use it when the user asks to write or bring up to date any of them, or to document for agents who the product is for, its design system or its threat model. Do not use it to build or restyle a screen, to record a single decision, or for AGENTS.md or a README.
metadata:
  author: edezacas
  version: "0.7.0"
---

Give the agent what it needs to decide as the user would. An agent is the only reader of these files.

## Files

| File | What it settles |
|---|---|
| `PRODUCT.md` | Who uses it and in what situation, what wins when two goals conflict, what must never happen or be claimed. Read [references/product.md](references/product.md) first |
| `DESIGN.md` | Which style new screens follow, what the user decided that the code does not show, which old code not to copy. Read [references/design.md](references/design.md) first |
| `SECURITY.md` | What is protected and from whom, which risks are accepted. Read [references/security.md](references/security.md) first. If it already holds the policy for reporting vulnerabilities, keep that and add a section. In a public repository ask before writing an accepted risk, because anyone can read it |

Work on what the user names. If they name nothing, take each file that applies, `PRODUCT.md` first because the others depend on it. A project with no interface has no `DESIGN.md`. New files go at the root unless the project keeps such documents elsewhere.

## Flow

Change only these documents and the links to them. What the code would need goes in your final message, even when the user accepts all your recommendations.

1. **Find what is already written.** The project may hold these rules under other names, such as agent docs, decision records or a style guide. Work on those files and never start a second source.
2. **Check it against the project.** Compare each statement with the code, the recorded decisions and the history since it was written.
3. **Ask, and change no file until the user answers.** In one message, ask only what decides a line you are about to write. Every question brings its evidence and one recommendation that the user can accept as it is. Ask about
   - each contradiction, even when the code seems to settle it, because the code may be what is wrong
   - each choice the project leaves open. What is repeated most shows the past, not what the user wants next
   - each risk nobody has accepted. Only the user accepts one, and a missing protection is not an acceptance
   - what you would remove or move between files.

   When an answer opens a new question or leaves one unsettled, ask it before writing.
4. **Write what is settled.** Under `## Open` goes only what the user chose to leave undecided, because every agent will stop there to ask. Settle a detail yourself with what the project already uses, or leave it out.
5. **Link each file** from `AGENTS.md`, or the instructions file the project uses, in one line that says which task needs it.

If nothing is open, write without asking.

## Text

- One rule or fact per line.
- Write what the user decided and what the code does not show or gets wrong. The agent reads the code, so leave out what it would find there.
- No introductions, descriptions, adjectives or history.
- Add a reason only if it tells when the rule stops applying, in half a line.
- Name the file that holds a value instead of copying the value.
- Each rule lives in one file. The others link to it.
- Replace a rule that changed. Do not note the change.
- Use the language of the project's documents.
