import { expect, it } from 'vitest'
import { totalUnits } from '../../src/orders/order'

it('adds quantities without validating them', () => {
  const line = (quantity: number) => ({ sku: 'A', unitPriceCents: 100, quantity })
  expect(totalUnits([])).toBe(0)
  expect(totalUnits([line(3), line(4)])).toBe(7)
  expect(totalUnits([line(-1), line(1.5)])).toBe(0.5)
})
