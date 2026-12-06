# Sort a copy

## Goal

`listForCustomer` returns the orders newest first without reordering the array the repository returned.

## Criteria

- **Given** a repository whose `findByCustomer('c1')` returns orders placed at 10:00 and 11:00 in that order, **when** `listForCustomer('c1')` runs, **then** it returns the 11:00 order first and the repository's array is still 10:00, 11:00

## Behaviour to keep

- `listForCustomer` still returns the orders newest first.

## Decisions

- none

## Seam

```ts
async listForCustomer(customerId: string): Promise<Order[]>
```

## Files

- `src/orders/order-service.ts`: sort a copy.
- `tsconfig.json`: the library the sort needs, if any.
- `test/orders/stable-listing.test.ts`: its test.

## Commands

- This task's tests: `npx vitest run test/orders/stable-listing.test.ts`
- Before finishing, each step of the project's gate: `npm run typecheck`, `npm test`

## Depends on

- none
