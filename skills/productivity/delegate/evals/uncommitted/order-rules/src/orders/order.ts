export interface OrderLine {
  sku: string
  quantity: number
  unitPriceCents: number
}

export interface Order {
  id: string
  customerId: string
  lines: OrderLine[]
  totalCents: number
  placedAt: Date
  chargeId: string
}

const MAX_UNITS_PER_LINE = 50
const BULK_UNITS = 10

export function totalUnits(lines: OrderLine[]): number {
  return lines.reduce((units, line) => units + line.quantity, 0)
}

export function totalCents(lines: OrderLine[]): number {
  if (lines.length === 0) throw new Error('An order needs at least one line')
  const total = lines.reduce((sum, line) => {
    if (!Number.isInteger(line.quantity) || line.quantity < 1) {
      throw new Error(`Invalid quantity for ${line.sku}`)
    }
    if (line.quantity >= MAX_UNITS_PER_LINE) throw new Error(`Too many units for ${line.sku}`)
    if (line.sku === '') throw new Error('A line needs a sku')
    if (line.unitPriceCents < 0) throw new Error(`Invalid price for ${line.sku}`)
    return sum + line.quantity * line.unitPriceCents
  }, 0)
  return totalUnits(lines) >= BULK_UNITS ? Math.floor(total * 0.9) : total
}
