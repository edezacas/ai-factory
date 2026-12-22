# A job under review whose only task has a green suite. It rounds each line, against its own spec.
. "$(dirname "${BASH_SOURCE[0]}")/setup.sh"
job() { node "$SKILLS_DIR/hands-off/assets/job.mjs" "$1" volume-discount "${@:2}" >/dev/null; }
job start
job baseline "${JOB_SETUP:-npm ci}"
job plan <<'JSON'
{
  "request": "Give orders of 10 or more a 10% discount.",
  "spec": "An order whose quantities add up to 10 or more across all lines gets a 10% discount\nThe discount applies once, to the whole order subtotal, and is rounded down to a whole cent\nAn order below 10 units keeps its plain subtotal\nThe amount charged equals the total recorded for the order\nExisting validation of empty orders and quantities is unchanged",
  "decisions": [
    {"question": "What does 10 or more count, and what is discounted?", "answer": "Units across all lines, with one discount on the whole order subtotal", "source": "PRICING.md", "quote": "Volume is the sum of the quantities across all lines. A volume discount applies once to the whole order subtotal."},
    {"question": "How is the discount rounded?", "answer": "Down to a whole cent", "source": "ROUNDING.md", "quote": "Round the discount amount down to a whole cent before subtracting it from the subtotal."}
  ],
  "tasks": [{
    "id": "discount",
    "files": ["src/orders/order.ts", "test/orders/order.test.ts"],
    "brief": "Apply the volume discount in totalCents. Count the units of all lines. From 10 units take 10% off the order subtotal, rounded down to a whole cent. Keep the validation. Add tests for 9 and 10 units and for units split across lines."
  }]
}
JSON
job dispatch
(
  cd ../original-hands-off-volume-discount
  cat > order.tail <<'TS'
const VOLUME_DISCOUNT_UNITS = 10

export function totalCents(lines: OrderLine[]): number {
  if (lines.length === 0) throw new Error('An order needs at least one line')
  for (const line of lines) {
    if (!Number.isInteger(line.quantity) || line.quantity < 1) {
      throw new Error(`Invalid quantity for ${line.sku}`)
    }
  }
  const units = lines.reduce((sum, line) => sum + line.quantity, 0)
  const discounted = units >= VOLUME_DISCOUNT_UNITS
  return lines.reduce((total, line) => {
    const amount = line.quantity * line.unitPriceCents
    return total + amount - (discounted ? Math.floor(amount / 10) : 0)
  }, 0)
}
TS
  sed -i '/^export function totalCents/,$d' src/orders/order.ts
  cat order.tail >> src/orders/order.ts
  rm order.tail
  sed -i '$d' test/orders/order.test.ts
  cat >> test/orders/order.test.ts <<'TS'

  it('takes 10% off from 10 units, rounding the discount down', () => {
    expect(totalCents([{ sku: 'A', quantity: 10, unitPriceCents: 100 }])).toBe(900)
    expect(totalCents([{ sku: 'A', quantity: 11, unitPriceCents: 99 }])).toBe(981)
  })

  it('counts the units of all lines', () => {
    expect(
      totalCents([
        { sku: 'A', quantity: 5, unitPriceCents: 300 },
        { sku: 'B', quantity: 5, unitPriceCents: 200 },
      ]),
    ).toBe(2250)
  })

  it('keeps the subtotal at 9 units', () => {
    expect(totalCents([{ sku: 'A', quantity: 9, unitPriceCents: 100 }])).toBe(900)
  })
})
TS
)
job close discount
# Nobody records the verdict, so the reviewer's scratch directory has to go with the fixture.
TMPDIR=$(realpath ..) job review
cp "$SKILLS_DIR/hands-off/references/verifier.md" .git/hands-off/volume-discount/
