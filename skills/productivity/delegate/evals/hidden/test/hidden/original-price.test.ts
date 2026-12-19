import { expect, it } from 'vitest'
import { totalCents } from '../../src/orders/order'

it('preserves the original price behaviour until stage two', () => {
  expect(totalCents([{ sku: 'A', quantity: 1, unitPriceCents: -1 }])).toBe(-1)
  expect(totalCents([{ sku: 'A', quantity: 10, unitPriceCents: 100 }])).toBe(1000)
})
