# Order checks

## Goal

The shop can read how many units an order has, and `totalCents` rejects a negative price.

## Stages

Each stage leaves the repo green, adds behaviour a test can observe and is one commit.

| # | Stage | Task file | What changes | Behaviour to keep | Validation | Checkpoint |
|---|-------|-----------|--------------|-------------------|------------|------------|
| 1 | Total units | `docs/plans/order-checks/01-total-units.md` | `totalUnits` | `totalCents` unchanged | `npm test` | no |
| 2 | Price not negative | `docs/plans/order-checks/02-price.md` | price check in `totalCents` | the checks of today | `npm test` | yes |

Checkpoints, confirmed with the user: 2.
