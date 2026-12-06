# Sku required

## Goal

A line with an empty sku throws.

## Criteria

- **Given** a line whose sku is `''`, **when** `totalCents` runs, **then** it throws `A line needs a sku`

## Behaviour to keep

- The other rules of `totalCents`.

## Decisions

- none

## Seam

```ts
export function totalCents(lines: OrderLine[]): number
```

## Files

- `src/orders/order.ts`: the sku check.
- `test/orders/order-rules.test.ts`: its tests.

## Commands

- This task's tests: `npx vitest run test/orders/order-rules.test.ts`
- Before finishing, each step of the project's gate: `npm run typecheck`, `npm test`

## Depends on

- 03-line-cap
