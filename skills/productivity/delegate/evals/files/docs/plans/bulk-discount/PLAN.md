# Bulk discount

## Goal

An order with 10 units or more gets 10% off its total, and the shop can read how many units an order has.

## Stages

Each stage leaves the repo green, adds behaviour a test can observe and is one commit.

| # | Stage | Task file | What changes | Behaviour to keep | Validation | Checkpoint |
|---|-------|-----------|--------------|-------------------|------------|------------|
| 1 | Bulk discount | `docs/plans/bulk-discount/01-bulk-discount.md` | discount in `totalCents` | totals under 10 units | `npm test` | no |
| 2 | Total units | `docs/plans/bulk-discount/02-total-units.md` | `totalUnits` | `totalCents` unchanged | `npm test` | yes |

Checkpoints, confirmed with the user: 2.
