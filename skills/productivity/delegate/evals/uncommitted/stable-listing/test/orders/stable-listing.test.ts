import { describe, expect, it } from 'vitest'
import type { Order } from '../../src/orders/order'
import type { OrderRepository } from '../../src/orders/order-repository'
import { OrderService } from '../../src/orders/order-service'

const orderAt = (id: string, time: string): Order => ({
  id,
  customerId: 'c1',
  lines: [],
  totalCents: 100,
  placedAt: new Date(time),
  chargeId: 'charge',
})

describe('listForCustomer', () => {
  it('returns newest first without reordering the repository array', async () => {
    const stored = [orderAt('early', '2026-01-01T10:00:00Z'), orderAt('late', '2026-01-01T11:00:00Z')]
    const repository: OrderRepository = { save: async () => {}, findByCustomer: async () => stored }
    const service = new OrderService(repository, { charge: async () => ({ chargeId: 'charge' }) })

    const orders = await service.listForCustomer('c1')

    expect(orders.map((order) => order.id)).toEqual(['late', 'early'])
    expect(stored.map((order) => order.id)).toEqual(['early', 'late'])
  })
})
