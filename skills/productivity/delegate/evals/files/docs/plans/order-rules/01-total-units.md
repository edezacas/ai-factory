# Total units

## Goal

`totalUnits(lines)` returns the units of an order, the sum of the quantity of every line.

## Criteria

- **Given** lines of 3 units and 4 units, **when** `totalUnits` runs, **then** it returns 7

## Behaviour to keep

- `totalCents` is unchanged.

## Decisions

- none

## Seam

```ts
export function totalUnits(lines: OrderLine[]): number // new
```

## Files

- `src/orders/order.ts`: add `totalUnits`.
- `test/orders/order-rules.test.ts`: its tests.

## Commands

- This task's tests: `npx vitest run test/orders/order-rules.test.ts`
- Before finishing, each step of the project's gate: `npm run typecheck`, `npm test`

## Depends on

- none
