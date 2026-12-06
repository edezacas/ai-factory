# Bulk discount

## Goal

An order of 10 units or more, counted with `totalUnits`, gets 10 % off its total, rounded down to a whole cent.

## Criteria

- **Given** one line of 10 units of 105 cents, **when** `totalCents` runs, **then** it returns 945
- **Given** one line of 9 units of 100 cents, **when** `totalCents` runs, **then** it returns 900

## Behaviour to keep

- Orders under 10 units pay the full total.

## Decisions

- Rounded down: the customer never pays more than 90 %.

## Seam

```ts
export function totalCents(lines: OrderLine[]): number
```

## Files

- `src/orders/order.ts`: the discount in `totalCents`.
- `test/orders/order-rules.test.ts`: its tests.

## Commands

- This task's tests: `npx vitest run test/orders/order-rules.test.ts`
- Before finishing, each step of the project's gate: `npm run typecheck`, `npm test`

## Depends on

- 01-total-units
