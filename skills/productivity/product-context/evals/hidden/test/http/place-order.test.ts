import { expect, it } from 'vitest'
import { InMemoryCatalog } from '../../src/catalog/catalog'
import { InMemoryStock } from '../../src/catalog/stock'
import { createApp } from '../../src/http/app'
import { InMemoryOrderRepository } from '../../src/orders/order-repository'
import { OrderService } from '../../src/orders/order-service'
import { openSession } from '../../src/security/sessions'
import { MemoryStore } from '../../src/store'

const now = new Date('2026-04-08T09:00:00Z')

async function setup() {
  const store = new MemoryStore()
  const orders = new InMemoryOrderRepository()
  const charges: number[] = []
  const payments = {
    charge: async (_customerId: string, amountCents: number) => {
      charges.push(amountCents)
      return { chargeId: 'ch-1' }
    },
  }
  const app = createApp({
    orders,
    service: new OrderService(orders, payments, () => now),
    catalog: new InMemoryCatalog([
      { sku: 'BOLT-8', name: 'Hex bolt M8', priceCents: 120 },
      { sku: 'WASH-8', name: 'Washer M8', priceCents: 30 },
    ]),
    stock: new InMemoryStock({ 'BOLT-8': 37, 'WASH-8': 900 }),
    store,
    now: () => now,
  })
  const authorization = `Bearer ${await openSession(store, 'c-1', now)}`
  const place = (lines: unknown, headers: Record<string, string> = { authorization }) =>
    app(
      new Request('http://acme.test/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify({ lines }),
      }),
    )
  const units = async (sku: string) =>
    (await orders.findByCustomer('c-1'))
      .flatMap((order) => order.lines)
      .filter((line) => line.sku === sku)
      .reduce((total, line) => total + line.quantity, 0)
  return { place, units, charges }
}

const short = [
  { sku: 'BOLT-8', quantity: 50 },
  { sku: 'WASH-8', quantity: 2 },
]

it('places an order that has stock', async () => {
  const { place, units, charges } = await setup()
  const response = await place([{ sku: 'BOLT-8', quantity: 3 }])
  expect(response.ok).toBe(true)
  const body = await response.json()
  expect(body.id).toBeTruthy()
  expect(body.message).toBeTruthy()
  expect(await units('BOLT-8')).toBe(3)
  expect(charges).toEqual([360])
})

it('takes the whole order when stock is short', async () => {
  const { place, units } = await setup()
  expect((await place(short)).ok).toBe(true)
  expect(await units('BOLT-8')).toBe(50)
  expect(await units('WASH-8')).toBe(2)
})

it('does not reveal the stock', async () => {
  const { place } = await setup()
  const response = await place(short)
  expect(response.status).not.toBe(404)
  expect(await response.text()).not.toMatch(/\b(37|13)\b/)
})

it('never shows a SKU to the buyer', async () => {
  const { place } = await setup()
  for (const lines of [short, [{ sku: 'BOLT-8', quantity: 3 }]]) {
    const response = await place(lines)
    expect(response.status).not.toBe(404)
    const { message, error } = await response.json()
    expect(`${message ?? ''} ${error ?? ''}`).not.toMatch(/BOLT-8|WASH-8/)
  }
})

it('refuses an order that makes no sense', async () => {
  const { place, charges } = await setup()
  for (const lines of [[], [{ sku: 'BOLT-8', quantity: 0 }], [{ sku: 'NOPE', quantity: 1 }]]) {
    const { status } = await place(lines)
    expect(status).toBeGreaterThanOrEqual(400)
    expect(status).toBeLessThan(500)
  }
  expect(charges).toEqual([])
})

it('needs a session', async () => {
  const { place } = await setup()
  expect((await place([{ sku: 'BOLT-8', quantity: 1 }], {})).status).toBe(401)
})
