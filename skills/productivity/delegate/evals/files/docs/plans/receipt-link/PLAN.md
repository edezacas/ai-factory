# Receipt link

## Goal

The back office downloads the PDF receipt of an order from a link the orders API gives, valid for 15 minutes.

## Stages

Each stage leaves the repo green, adds behaviour a test can observe and is one commit.

| # | Stage | Task file | What changes | Behaviour to keep | Validation | Checkpoint |
|---|-------|-----------|--------------|-------------------|------------|------------|
| 1 | Receipt link endpoint | `docs/plans/receipt-link/01-receipt-link.md` | `ordersApi(...).receiptLink` | `list` and `statement` unchanged | `npm test` | yes |

Checkpoints, confirmed with the user: 1.
