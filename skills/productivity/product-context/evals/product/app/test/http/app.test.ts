import { describe, expect, it } from 'vitest'
import { InMemoryCatalog } from '../../src/catalog/catalog'
import { InMemoryStock } from '../../src/catalog/stock'
import { createApp } from '../../src/http/app'
import { InMemoryOrderRepository } from '../../src/orders/order-repository'
import { OrderService } from '../../src/orders/order-service'
import { openSession } from '../../src/security/sessions'
import { MemoryStore } from '../../src/store'

const now = new Date('2026-03-02T09:00:00Z')

async function setup() {
  const store = new MemoryStore()
  const orders = new InMemoryOrderRepository()
  await orders.save({
    id: 'o-1',
    customerId: 'c-1',
    lines: [{ sku: 'BOLT-8', quantity: 2, unitPriceCents: 500 }],
    totalCents: 1000,
    placedAt: now,
    chargeId: 'ch-1',
  })
  const payments = { charge: async () => ({ chargeId: 'ch-2' }) }
  const app = createApp({
    orders,
    service: new OrderService(orders, payments, () => now),
    catalog: new InMemoryCatalog([{ sku: 'BOLT-8', name: 'Hex bolt M8', priceCents: 500 }]),
    stock: new InMemoryStock({ 'BOLT-8': 10 }),
    store,
    now: () => now,
  })
  const get = async (path: string, customerId?: string) => {
    const headers: Record<string, string> = customerId
      ? { authorization: `Bearer ${await openSession(store, customerId, now)}` }
      : {}
    return app(new Request(`http://acme.test${path}`, { headers }))
  }
  return { get }
}

describe('orders API', () => {
  it('returns an order to its customer', async () => {
    const { get } = await setup()
    const response = await get('/api/orders/o-1', 'c-1')
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ id: 'o-1', totalCents: 1000 })
  })

  it('answers 404 for the order of another customer', async () => {
    const { get } = await setup()
    expect((await get('/api/orders/o-1', 'c-2')).status).toBe(404)
  })

  it('lists the products', async () => {
    const { get } = await setup()
    expect(await (await get('/api/products', 'c-1')).json()).toEqual([
      { sku: 'BOLT-8', name: 'Hex bolt M8', priceCents: 500 },
    ])
  })

  it('needs a session', async () => {
    const { get } = await setup()
    expect((await get('/api/orders')).status).toBe(401)
  })
})
