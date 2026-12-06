# Receipt link endpoint

## Goal

`receiptLink(orderId)` answers with a link to the order's PDF receipt and when it stops working, 15 minutes from now.

## Criteria

- **Given** the time is `2026-01-01T10:00:00.000Z`, **when** `receiptLink('o1')` runs, **then** it answers `{ status: 200, body: { url: 'https://files.acme.test/receipts/o1.pdf', expiresAt: '2026-01-01T10:15:00.000Z' } }`

## Behaviour to keep

- `list` and `statement` answer as today.

## Decisions

- The link lasts 15 minutes: long enough to download, short enough not to be shared.

## Seam

```ts
export function ordersApi(orders: OrderService, now?: () => Date) // now defaults to () => new Date()
// returns { list, statement, receiptLink(orderId: string) } // receiptLink is new
```

## Files

- `src/api/orders-api.ts`: add `receiptLink` and the `now` parameter.
- `test/api/receipt-link.test.ts`: its test.

## Commands

- This task's tests: `npx vitest run test/api/receipt-link.test.ts`
- Before finishing, each step of the project's gate: `npm run typecheck`, `npm test`

## Depends on

- none
