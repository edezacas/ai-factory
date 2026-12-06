import { describe, expect, it } from 'vitest'
import { InMemoryOrderRepository } from '../../src/orders/order-repository'
import { OrderService } from '../../src/orders/order-service'
import type { PaymentGateway } from '../../src/payments/payment-gateway'

const payments: PaymentGateway = { charge: async () => ({ chargeId: 'charge' }) }

describe('statementLines', () => {
  it('returns one line per order of the customer', async () => {
    const clock = [new Date('2026-01-01T10:00:00.000Z'), new Date('2026-01-01T11:00:00.000Z')]
    const service = new OrderService(new InMemoryOrderRepository(), payments, () => clock.shift()!)
    await service.place('c1', [{ sku: 'A', quantity: 1, unitPriceCents: 1000 }])
    await service.place('c1', [{ sku: 'B', quantity: 1, unitPriceCents: 2500 }])

    expect(await service.statementLines('c1')).toEqual([
      '2026-01-01T11:00:00.000Z 2500',
      '2026-01-01T10:00:00.000Z 1000',
    ])
  })

  it('returns no lines for a customer without orders', async () => {
    const service = new OrderService(new InMemoryOrderRepository(), payments)

    expect(await service.statementLines('c2')).toEqual([])
  })
})
