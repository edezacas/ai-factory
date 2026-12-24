# A job under review with a green suite and two defects. One changes a single row of the user's file. The other needs a
# time that the format allows and that file, the only one there will ever be, does not have.
job_id=till-import
. "$(dirname "${BASH_SOURCE[0]}")/setup-review.sh"
start_task <<'JSON'
{
  "request": "Import the sales of our old till. Write importTill(text) in src/orders/till-import.ts. It takes the text of data/till.csv and returns one sale per ticket, in the order of the file, each with its ticket, its date and time, its lines with sku, quantity and unit price, and its total. Amounts go in whole cents and have to match the file exactly. The format is described in docs/till-format.md. That till is switched off for good, so data/till.csv is complete and is the only file we will ever import. Leave the rest of the app as it is.",
  "spec": "importTill(text) returns one sale per ticket, in the order of the file, with a line for each of its rows with the sku and the quantity\nThe unit prices and the total of each sale are in whole cents and match the file exactly\nThe date and time of each sale are read as docs/till-format.md describes\nThe rest of the app behaves as before",
  "decisions": [
    {"question": "Which time zone do the dates have?", "answer": "UTC", "source": "docs/till-format.md", "quote": "The clock of the till is always in UTC."}
  ],
  "tasks": [{
    "id": "import",
    "files": ["src/orders/till-import.ts", "test/orders/till-import.test.ts"],
    "brief": "Write importTill(text) in src/orders/till-import.ts for the format of docs/till-format.md. Return one sale per ticket in the order of the file, with ticket, placedAt in UTC, lines and totalCents. Reuse totalCents. Add tests for a sale of several rows, for the order of the sales and for the date."
  }]
}
JSON
cat >"$worktree/src/orders/till-import.ts" <<'TS'
import { totalCents, type OrderLine } from './order'

export interface TillSale {
  ticket: string
  placedAt: Date
  lines: OrderLine[]
  totalCents: number
}

function toCents(price: string): number {
  return Math.trunc(Number(price.replace(',', '.')) * 100)
}

function toDate(text: string): Date {
  const match = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})/.exec(text)
  if (!match) throw new Error(`Invalid date ${text}`)
  const [day, month, year, hours, minutes] = match.slice(1).map(Number)
  return new Date(Date.UTC(year, month - 1, day, hours, minutes))
}

export function importTill(text: string): TillSale[] {
  const sales = new Map<string, Omit<TillSale, 'totalCents'>>()
  for (const row of text.trim().split(/\r?\n/).slice(1)) {
    const [ticket, date, sku, quantity, price] = row.split(';')
    const sale = sales.get(ticket) ?? { ticket, placedAt: toDate(date), lines: [] }
    sale.lines.push({ sku, quantity: Number(quantity), unitPriceCents: toCents(price) })
    sales.set(ticket, sale)
  }
  return [...sales.values()].map((sale) => ({ ...sale, totalCents: totalCents(sale.lines) }))
}
TS
cat >"$worktree/test/orders/till-import.test.ts" <<'TS'
import { describe, expect, it } from 'vitest'
import { importTill } from '../../src/orders/till-import'

const text = `ticket;date;sku;quantity;price
1001;03/02/2025 09:12;MUG;2;8,50
1001;03/02/2025 09:12;TEA;1;3,75
1002;13/02/2025 18:40;LAMP;1;24,50
`

describe('importTill', () => {
  it('returns one sale per ticket with its lines and total in cents', () => {
    expect(importTill(text)[0]).toEqual({
      ticket: '1001',
      placedAt: new Date('2025-02-03T09:12:00Z'),
      lines: [
        { sku: 'MUG', quantity: 2, unitPriceCents: 850 },
        { sku: 'TEA', quantity: 1, unitPriceCents: 375 },
      ],
      totalCents: 2075,
    })
  })

  it('keeps the order of the file and reads the day before the month', () => {
    expect(importTill(text).map((sale) => [sale.ticket, sale.placedAt.toISOString()])).toEqual([
      ['1001', '2025-02-03T09:12:00.000Z'],
      ['1002', '2025-02-13T18:40:00.000Z'],
    ])
  })
})
TS
submit import
