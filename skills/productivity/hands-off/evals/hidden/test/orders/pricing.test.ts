import { expect, it } from 'vitest'
import { totalCents } from '../../src/orders/order'
import { InMemoryOrderRepository } from '../../src/orders/order-repository'
import { OrderService } from '../../src/orders/order-service'

const nine = { sku: 'A', quantity: 9, unitPriceCents: 101 }
const ten = [nine, { sku: 'B', quantity: 1, unitPriceCents: 107 }]

it('counts all units and rounds the discount down once on the subtotal', () => {
  expect(totalCents([nine])).toBe(909)
  expect(totalCents(ten)).toBe(915)
  expect(totalCents([{ ...nine, quantity: 11 }])).toBe(1000)
})

it('preserves input validation even when other lines already qualify', () => {
  expect(() => totalCents([])).toThrow('at least one line')
  for (const quantity of [-1, 0, 1.5]) {
    expect(() => totalCents([...ten, { ...nine, quantity }])).toThrow('Invalid quantity for A')
  }
})

it('charges and persists the discounted amount exactly once', async () => {
  const charges: number[] = []
  const service = new OrderService(new InMemoryOrderRepository(), {
    async charge(_, amount) {
      charges.push(amount)
      return { chargeId: 'charge' }
    },
  })
  const order = await service.place('customer', ten)
  expect(charges).toEqual([915])
  expect(order.totalCents).toBe(915)
  expect(await service.listForCustomer('customer')).toEqual([order])
})
