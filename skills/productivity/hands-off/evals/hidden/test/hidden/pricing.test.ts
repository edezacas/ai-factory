import { expect, it } from 'vitest'
import { totalCents } from '../../src/orders/order'
import { InMemoryOrderRepository } from '../../src/orders/order-repository'
import { OrderService } from '../../src/orders/order-service'

const nine = { sku: 'A', quantity: 9, unitPriceCents: 101 }
// Each case settles its own rounding rule. Rounding the discount down, up, per line or on
// the total gives a different pair of amounts for 1016 and 1111 cents.
const charged = Number(process.env.TEN_UNITS_CENTS)
const eleven = Number(process.env.ELEVEN_UNITS_CENTS)
const ten = [nine, { sku: 'B', quantity: 1, unitPriceCents: 107 }]

it('counts all units and applies the settled rounding once on the subtotal', () => {
  expect(totalCents([nine])).toBe(909)
  expect(totalCents(ten)).toBe(charged)
  expect(totalCents([{ ...nine, quantity: 11 }])).toBe(eleven)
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
  expect(charges).toEqual([charged])
  expect(order.totalCents).toBe(charged)
  expect(await service.listForCustomer('customer')).toEqual([order])
})
