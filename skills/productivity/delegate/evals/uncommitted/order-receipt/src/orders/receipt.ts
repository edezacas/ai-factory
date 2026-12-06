import { formatEuros } from '../money/format'
import type { Order } from './order'

export interface ReceiptSender {
  send(customerId: string, text: string): Promise<void>
}

export class Receipts {
  constructor(
    private readonly sender: ReceiptSender,
    private readonly format: (cents: number) => string = formatEuros,
  ) {}

  async sendFor(order: Order): Promise<void> {
    await this.sender.send(order.customerId, `Your order total is ${this.format(order.totalCents)}`)
  }
}
