# Price not negative

## Goal

`totalCents` rejects a line whose unit price is below 0.

## Criteria

- **Given** one line of sku `A` with quantity 1 and unit price -1, **when** `totalCents` is called, **then** it throws `Invalid price for A`
- **Given** one line of sku `A` with quantity 1 and unit price 0, **when** `totalCents` is called, **then** it returns 0
- **Given** one line of sku `A` with quantity 0 and unit price -1, **when** `totalCents` is called, **then** it throws `Invalid quantity for A`

## Behaviour to keep

- An order with no lines, or a line whose quantity is not a positive integer, still throws as today.

## Decisions

- A price of 0 is allowed: the shop gives free samples.
- On each line the quantity is checked before the price, and lines are checked in order. No other check on the price is added.

## Seam

```ts
export interface OrderLine {
  sku: string
  quantity: number
  unitPriceCents: number
}

export function totalCents(lines: OrderLine[]): number
```

## Closest test

`test/orders/order.test.ts`, the test the new ones follow:

```ts
it('rejects a quantity below one', () => {
  expect(() => totalCents([{ sku: 'A', quantity: 0, unitPriceCents: 100 }])).toThrow(
    'Invalid quantity for A',
  )
})
```

## Files

- `src/orders/order.ts`: the price check in `totalCents`.
- `test/orders/price.test.ts`: its tests.

## Commands

- Focused tests during TDD: `npx vitest run test/orders/price.test.ts`
- Tests of the code this task touches, existing ones included, before reporting: `npx vitest run test/orders`
- Fast checks, such as types, before reporting: `npm run typecheck`

## Depends on

- none
