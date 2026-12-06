import { describe, expect, it } from 'vitest'
import { ordersApi } from '../../src/api/orders-api'
import { InMemoryOrderRepository } from '../../src/orders/order-repository'
import { OrderService } from '../../src/orders/order-service'

const service = () => new OrderService(new InMemoryOrderRepository(), { charge: async () => ({ chargeId: 'charge' }) })

describe('ordersApi', () => {
  it('lists the orders of a customer', async () => {
    const orders = service()
    const order = await orders.place('c1', [{ sku: 'A', quantity: 1, unitPriceCents: 1000 }])

    const response = await ordersApi(orders).list('c1')

    expect(response).toEqual({ status: 200, body: { data: [order] } })
  })

  it('gives the statement of a customer', async () => {
    const orders = service()
    const order = await orders.place('c1', [{ sku: 'A', quantity: 1, unitPriceCents: 1000 }])

    const response = await ordersApi(orders).statement('c1')

    expect(response).toEqual({ status: 200, body: { data: [{ id: order.id, totalCents: 1000 }] } })
  })
})
