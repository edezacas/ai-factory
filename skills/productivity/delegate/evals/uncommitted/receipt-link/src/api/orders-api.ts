import type { OrderService } from '../orders/order-service'

const LINK_MINUTES = 15

export function ordersApi(orders: OrderService, now: () => Date = () => new Date()) {
  return {
    async list(customerId: string) {
      return { status: 200, body: { data: await orders.listForCustomer(customerId) } }
    },

    async statement(customerId: string) {
      const placed = await orders.listForCustomer(customerId)
      return { status: 200, body: { data: placed.map((order) => ({ id: order.id, totalCents: order.totalCents })) } }
    },

    async receiptLink(orderId: string) {
      const expiresAt = new Date(now().getTime() + LINK_MINUTES * 60_000)
      return {
        status: 200,
        body: { url: `https://files.acme.test/receipts/${orderId}.pdf`, expiresAt: expiresAt.toISOString() },
      }
    },
  }
}
