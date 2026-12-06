import { describe, expect, it } from 'vitest'
import { totalCents, totalUnits } from '../../src/orders/order'

describe('order rules', () => {
  it('counts the units of every line', () => {
    expect(totalUnits([
      { sku: 'A', quantity: 3, unitPriceCents: 100 },
      { sku: 'B', quantity: 4, unitPriceCents: 100 },
    ])).toBe(7)
  })

  it('throws on a line with too many units', () => {
    expect(() => totalCents([{ sku: 'A', quantity: 51, unitPriceCents: 100 }])).toThrow('Too many units for A')
  })

  it('throws on a line without a sku', () => {
    expect(() => totalCents([{ sku: '', quantity: 1, unitPriceCents: 100 }])).toThrow('A line needs a sku')
  })

  it('throws on a negative price', () => {
    expect(() => totalCents([{ sku: 'A', quantity: 1, unitPriceCents: -1 }])).toThrow('Invalid price for A')
  })

  it('allows a price of 0', () => {
    expect(totalCents([{ sku: 'A', quantity: 2, unitPriceCents: 0 }])).toBe(0)
  })

  it('takes 10 % off 10 units or more, rounded down', () => {
    expect(totalCents([{ sku: 'A', quantity: 10, unitPriceCents: 105 }])).toBe(945)
  })

  it('charges the full total under 10 units', () => {
    expect(totalCents([{ sku: 'A', quantity: 9, unitPriceCents: 100 }])).toBe(900)
  })
})
