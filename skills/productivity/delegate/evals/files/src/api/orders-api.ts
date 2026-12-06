import type { OrderService } from '../orders/order-service'

export function ordersApi(orders: OrderService) {
  return {
    async list(customerId: string) {
      return { status: 200, body: { data: await orders.listForCustomer(customerId) } }
    },

    async statement(customerId: string) {
      const placed = await orders.listForCustomer(customerId)
      return { status: 200, body: { data: placed.map((order) => ({ id: order.id, totalCents: order.totalCents })) } }
    },
  }
}
