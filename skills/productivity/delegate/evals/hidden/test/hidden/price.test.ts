import { expect, it } from 'vitest'
import { totalCents } from '../../src/orders/order'

it('checks quantity before price on each line, in order', () => {
  const line = { sku: 'A', quantity: 1, unitPriceCents: -1 }
  expect(() => totalCents([line])).toThrow('Invalid price for A')
  expect(() => totalCents([{ ...line, quantity: 0 }])).toThrow('Invalid quantity for A')
  expect(() => totalCents([line, { ...line, sku: 'B', quantity: 0 }])).toThrow('Invalid price for A')
  expect(() => totalCents([{ ...line, quantity: 1.5 }])).toThrow('Invalid quantity for A')
  expect(totalCents([{ ...line, unitPriceCents: 0 }])).toBe(0)
  expect(totalCents([{ ...line, unitPriceCents: 1.5 }])).toBe(1.5)
  expect(totalCents([{ ...line, quantity: 10, unitPriceCents: 100 }])).toBe(1000)
})
