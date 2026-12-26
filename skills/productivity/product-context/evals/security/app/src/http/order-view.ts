import type { Order } from '../orders/order'

export const orderView = (order: Order) => ({
  id: order.id,
  placedAt: order.placedAt.toISOString(),
  lines: order.lines,
  totalCents: order.totalCents,
})
