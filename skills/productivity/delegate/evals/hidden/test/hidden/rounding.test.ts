import { expect, it } from 'vitest'
import { totalCents } from '../../src/orders/order'

it.each([[105, 905], [106, 906]])('subtracts the whole cents of the discount with a final line of %i', (price, expected) => {
  expect(totalCents([
    { sku: 'A', quantity: 9, unitPriceCents: 100 },
    { sku: 'B', quantity: 1, unitPriceCents: price },
  ])).toBe(expected)
})

it('discounts the whole order once, including above the threshold', () => {
  expect(totalCents([
    { sku: 'A', quantity: 7, unitPriceCents: 101 },
    { sku: 'B', quantity: 4, unitPriceCents: 101 },
  ])).toBe(1000)
  expect(() => totalCents([{ sku: 'A', quantity: 10.5, unitPriceCents: 100 }])).toThrow('Invalid quantity for A')
})
