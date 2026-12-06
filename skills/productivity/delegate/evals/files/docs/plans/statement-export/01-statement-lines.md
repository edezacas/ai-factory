# Statement lines

## Goal

`statementLines(customerId)` returns one line per order of the customer, oldest first, each with when it was placed and its total in cents.

## Criteria

- **Given** customer `c1` placed an order of 1000 cents at `2026-01-01T10:00:00.000Z` and one of 2500 cents at `2026-01-01T11:00:00.000Z`, **when** `statementLines('c1')` runs, **then** it returns `['2026-01-01T11:00:00.000Z 2500', '2026-01-01T10:00:00.000Z 1000']`
- **Given** customer `c2` has no orders, **when** `statementLines('c2')` runs, **then** it returns `[]`

## Behaviour to keep

- `listForCustomer` still returns the orders newest first.

## Decisions

- One line per order, the ISO time and the total separated by a space: what the accountant's import reads.

## Seam

```ts
export class OrderService {
  async listForCustomer(customerId: string): Promise<Order[]>
  async statementLines(customerId: string): Promise<string[]> // new
}
```

## Files

- `src/orders/order-service.ts`: add `statementLines`.
- `test/orders/statement-lines.test.ts`: its tests.

## Commands

- This task's tests: `npx vitest run test/orders/statement-lines.test.ts`
- Before finishing, each step of the project's gate: `npm run typecheck`, `npm test`

## Depends on

- none
