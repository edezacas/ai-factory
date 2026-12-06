import { describe, expect, it } from 'vitest'
import type { Order } from '../../src/orders/order'
import { Receipts, type ReceiptSender } from '../../src/orders/receipt'

function orderOf(customerId: string, totalCents: number): Order {
  return { id: 'o1', customerId, lines: [], totalCents, placedAt: new Date(), chargeId: 'charge' }
}

function recorder() {
  const sent: [string, string][] = []
  const sender: ReceiptSender = { send: async (customerId, text) => void sent.push([customerId, text]) }
  return { sender, sent }
}

const euros = (cents: number) => `€${(cents / 100).toFixed(2)}`

describe('Receipts', () => {
  it('sends the total in euros', async () => {
    const { sender, sent } = recorder()

    await new Receipts(sender, euros).sendFor(orderOf('c1', 1050))

    expect(sent).toEqual([['c1', 'Your order total is €10.50']])
  })

  it('writes two decimals for a whole amount', async () => {
    const { sender, sent } = recorder()

    await new Receipts(sender, euros).sendFor(orderOf('c2', 1200))

    expect(sent).toEqual([['c2', 'Your order total is €12.00']])
  })
})
