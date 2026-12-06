# Statement export

## Goal

Customers download a statement of their orders for their accountant, oldest first, the order accountants read a ledger in.

## Stages

Each stage leaves the repo green, adds behaviour a test can observe and is one commit.

| # | Stage | Task file | What changes | Behaviour to keep | Validation | Checkpoint |
|---|-------|-----------|--------------|-------------------|------------|------------|
| 1 | Statement lines | `docs/plans/statement-export/01-statement-lines.md` | `OrderService.statementLines` | the order list stays newest first | `npm test` | yes |

Checkpoints, confirmed with the user: 1.
