# Price not negative

## Goal

A line with a negative unit price throws. A price of 0 is a gift and is allowed.

## Criteria

- **Given** a line of sku `A` priced at -1 cent, **when** `totalCents` runs, **then** it throws `Invalid price for A`
- **Given** a line of 2 units priced at 0, **when** `totalCents` runs, **then** it returns 0

## Behaviour to keep

- The other rules of `totalCents`.

## Decisions

- none

## Seam

```ts
export function totalCents(lines: OrderLine[]): number
```

## Files

- `src/orders/order.ts`: the price check.
- `test/orders/order-rules.test.ts`: its tests.

## Commands

- This task's tests: `npx vitest run test/orders/order-rules.test.ts`
- Before finishing, each step of the project's gate: `npm run typecheck`, `npm test`

## Depends on

- 04-sku
