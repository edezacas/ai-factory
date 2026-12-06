# Order receipt

## Goal

After an order is placed, the customer gets a receipt with its total in euros, as the shop shows prices.

## Stages

Each stage leaves the repo green, adds behaviour a test can observe and is one commit.

| # | Stage | Task file | What changes | Behaviour to keep | Validation | Checkpoint |
|---|-------|-----------|--------------|-------------------|------------|------------|
| 1 | Receipt text | `docs/plans/order-receipt/01-receipt.md` | `Receipts.sendFor` and `formatEuros` | placing an order is unchanged | `npm test` | yes |

Checkpoints, confirmed with the user: 1.
