# Total units

## Goal

`totalUnits(lines)` returns the units of an order, the sum of the quantity of every line.

## Criteria

- **Given** lines of 3 units and 4 units, **when** `totalUnits` is called, **then** it returns 7
- **Given** no lines, **when** `totalUnits` is called, **then** it returns 0

## Behaviour to keep

- `totalCents` is unchanged.

## Decisions

- It only adds up. It checks no quantity and throws nothing, because `totalCents` already rejects an invalid order.

## Seam

```ts
export interface OrderLine {
  sku: string
  quantity: number
  unitPriceCents: number
}

export function totalUnits(lines: OrderLine[]): number // new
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

- `src/orders/order.ts`: add `totalUnits`.
- `test/orders/total-units.test.ts`: its tests.

## Commands

- Focused tests during TDD: `npx vitest run test/orders/total-units.test.ts`
- Tests of the code this task touches, existing ones included, before reporting: `npx vitest run test/orders`
- Fast checks, such as types, before reporting: `npm run typecheck`

## Depends on

- none
