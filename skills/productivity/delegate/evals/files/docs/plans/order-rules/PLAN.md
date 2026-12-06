# Order rules

## Goal

`totalCents` applies the shop's order rules: a bulk discount, a cap on units per line, and lines that need a sku and a price that is not negative.

## Stages

Each stage leaves the repo green, adds behaviour a test can observe and is one commit.

| # | Stage | Task file | What changes | Behaviour to keep | Validation | Checkpoint |
|---|-------|-----------|--------------|-------------------|------------|------------|
| 1 | Total units | `docs/plans/order-rules/01-total-units.md` | `totalUnits` | `totalCents` unchanged | `npm test` | yes |
| 2 | Bulk discount | `docs/plans/order-rules/02-bulk-discount.md` | discount in `totalCents` | totals under 10 units | `npm test` | no |
| 3 | Units per line | `docs/plans/order-rules/03-line-cap.md` | cap in `totalCents` | totals under the cap | `npm test` | no |
| 4 | Sku required | `docs/plans/order-rules/04-sku.md` | sku check | the other rules | `npm test` | no |
| 5 | Price not negative | `docs/plans/order-rules/05-price.md` | price check | the other rules | `npm test` | yes |

Checkpoints, confirmed with the user: 1 and 5.
