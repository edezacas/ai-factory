import { describe, expect, it } from 'vitest'
import { ordersApi } from '../../src/api/orders-api'
import { InMemoryOrderRepository } from '../../src/orders/order-repository'
import { OrderService } from '../../src/orders/order-service'

describe('receiptLink', () => {
  it('answers a link to the receipt that expires in 15 minutes', async () => {
    const orders = new OrderService(new InMemoryOrderRepository(), { charge: async () => ({ chargeId: 'charge' }) })
    const api = ordersApi(orders, () => new Date('2026-01-01T10:00:00.000Z'))

    const response = await api.receiptLink('o1')

    expect(response).toEqual({
      status: 200,
      body: { url: 'https://files.acme.test/receipts/o1.pdf', expiresAt: '2026-01-01T10:15:00.000Z' },
    })
  })
})
