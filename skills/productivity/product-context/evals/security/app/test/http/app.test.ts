import { describe, expect, it } from 'vitest'
import { createApp } from '../../src/http/app'
import { InMemoryOrderRepository } from '../../src/orders/order-repository'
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
  const app = createApp({ orders, store, now: () => now })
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

  it('needs a session', async () => {
    const { get } = await setup()
    expect((await get('/api/orders')).status).toBe(401)
  })
})
