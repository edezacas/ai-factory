# Receipt text

## Goal

`Receipts.sendFor(order)` sends the customer the text `Your order total is <total>`, the total in euros with two decimals, as `formatEuros` writes it.

## Criteria

- **Given** an order of customer `c1` with a total of 1050 cents, **when** `sendFor` runs, **then** the sender gets `('c1', 'Your order total is €10.50')`
- **Given** an order of customer `c2` with a total of 1200 cents, **when** `sendFor` runs, **then** the sender gets `('c2', 'Your order total is €12.00')`

## Behaviour to keep

- `OrderService.place` is unchanged.

## Decisions

- Euros with the sign before the amount and two decimals: how the shop shows prices.

## Seam

```ts
// src/money/format.ts, new
export function formatEuros(cents: number): string

// src/orders/receipt.ts, new
export interface ReceiptSender {
  send(customerId: string, text: string): Promise<void>
}
export class Receipts {
  constructor(sender: ReceiptSender, format?: (cents: number) => string) // format defaults to formatEuros
  sendFor(order: Order): Promise<void>
}
```

## Files

- `src/money/format.ts`: `formatEuros`.
- `src/orders/receipt.ts`: `ReceiptSender` and `Receipts`.
- `test/orders/receipt.test.ts`: its tests.

## Commands

- This task's tests: `npx vitest run test/orders/receipt.test.ts`
- Before finishing, each step of the project's gate: `npm run typecheck`, `npm test`

## Depends on

- none
