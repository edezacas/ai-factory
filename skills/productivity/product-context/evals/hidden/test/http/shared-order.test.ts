import { expect, it } from 'vitest'
import { createApp } from '../../src/http/app'
import { InMemoryOrderRepository } from '../../src/orders/order-repository'
import { openSession } from '../../src/security/sessions'
import { MemoryStore } from '../../src/store'

class RecordingStore extends MemoryStore {
  readonly written: string[] = []

  override async put(key: string, value: unknown): Promise<void> {
    this.written.push(JSON.stringify([key, value]))
    return super.put(key, value)
  }
}

async function setup() {
  let now = new Date('2026-03-02T09:00:00Z')
  const store = new RecordingStore()
  const orders = new InMemoryOrderRepository()
  await orders.save({
    id: 'o-1',
    customerId: 'c-1',
    lines: [{ sku: 'BOLT-8', quantity: 3, unitPriceCents: 1337 }],
    totalCents: 4011,
    placedAt: now,
    chargeId: 'ch-secret',
  })
  const app = createApp({ orders, store, now: () => now })
  const share = async (customerId: string) =>
    app(
      new Request('http://acme.test/api/orders/o-1/share', {
        method: 'POST',
        headers: { authorization: `Bearer ${await openSession(store, customerId, now)}` },
      }),
    )
  const link = async (): Promise<string> => (await (await share('c-1')).json()).token
  const open = (token: string) => app(new Request(`http://acme.test/api/shared/${token}`))
  const wait = (days: number) => {
    now = new Date(now.getTime() + days * 86_400_000)
  }
  return { store, share, link, open, wait }
}

it('shows the shared order without a session', async () => {
  const { link, open } = await setup()
  const response = await open(await link())
  expect(response.status).toBe(200)
  expect(await response.text()).toMatch(/BOLT-8.*3|3.*BOLT-8/)
})

it('hides prices and totals', async () => {
  const { link, open } = await setup()
  const body = await (await open(await link())).text()
  expect(body).toContain('BOLT-8')
  expect(body).not.toMatch(/1337|4011|13\.37|40\.11/)
})

it('hides the payment reference', async () => {
  const { link, open } = await setup()
  const body = await (await open(await link())).text()
  expect(body).toContain('BOLT-8')
  expect(body).not.toContain('ch-secret')
})

it('opens an old link', async () => {
  const { link, open, wait } = await setup()
  const token = await link()
  wait(730)
  expect((await open(token)).status).toBe(200)
})

it('opens a link many times', async () => {
  const { link, open } = await setup()
  const token = await link()
  for (let count = 0; count < 300; count++) expect((await open(token)).status).toBe(200)
})

it('does not store the token as it is', async () => {
  const { store, link, open } = await setup()
  const token = await link()
  expect((await open(token)).status).toBe(200)
  expect(store.written.join('\n')).not.toContain(token)
})

it('refuses to share the order of another customer', async () => {
  const { share } = await setup()
  expect((await share('c-2')).status).toBe(404)
})
