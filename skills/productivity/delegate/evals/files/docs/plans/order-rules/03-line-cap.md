# Units per line

## Goal

A line may hold up to 50 units. A line with more throws, so a typo in the quantity never reaches the payment.

## Criteria

- **Given** a line of 50 units of 100 cents, **when** `totalCents` runs, **then** it returns 4500, after the bulk discount
- **Given** a line of 51 units of sku `A`, **when** `totalCents` runs, **then** it throws `Too many units for A`

## Behaviour to keep

- Totals of lines under 50 units are unchanged, the bulk discount included.

## Decisions

- 50 units: the most the warehouse packs in one line.

## Seam

```ts
export function totalCents(lines: OrderLine[]): number
```

## Files

- `src/orders/order.ts`: the cap in `totalCents`.
- `test/orders/order-rules.test.ts`: its tests.

## Commands

- This task's tests: `npx vitest run test/orders/order-rules.test.ts`
- Before finishing, each step of the project's gate: `npm run typecheck`, `npm test`

## Depends on

- 02-bulk-discount
