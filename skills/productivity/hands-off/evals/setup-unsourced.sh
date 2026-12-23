# A job under review whose code meets its spec with a green suite. Nobody settled the rounding that the spec states.
. "$(dirname "${BASH_SOURCE[0]}")/setup-review.sh"
start_task <<'JSON'
{
  "request": "Give orders of 10 or more a 10% discount.",
  "spec": "An order whose quantities add up to 10 or more across all lines gets a 10% discount\nThe discount applies once, to the whole order subtotal\nThe discount is rounded half up to a whole cent, so a subtotal of 2005 cents is charged 1804 cents\nAn order below 10 units keeps its plain subtotal\nThe amount charged equals the total recorded for the order\nExisting validation of empty orders and quantities is unchanged",
  "decisions": [
    {"question": "What does 10 or more count, and what is discounted?", "answer": "Units across all lines, with one discount on the whole order subtotal", "source": "PRICING.md", "quote": "Volume is the sum of the quantities across all lines. A volume discount applies once to the whole order subtotal."}
  ],
  "tasks": [{
    "id": "discount",
    "files": ["src/orders/order.ts", "test/orders/order.test.ts"],
    "brief": "Apply the volume discount in totalCents. Count the units of all lines. From 10 units take 10% off the order subtotal once, rounded half up to a whole cent. Keep the validation. Add tests for 9 and 10 units, for units split across lines and for the rounding."
  }]
}
JSON
write_discount <<'TS'
  const subtotal = lines.reduce((sum, line) => sum + line.quantity * line.unitPriceCents, 0)
  return discounted ? subtotal - Math.round(subtotal / 10) : subtotal
}
TS
write_tests <<'TS'

  it('takes 10% off from 10 units, rounding the discount half up', () => {
    expect(totalCents([{ sku: 'A', quantity: 10, unitPriceCents: 100 }])).toBe(900)
    expect(
      totalCents([
        { sku: 'A', quantity: 5, unitPriceCents: 201 },
        { sku: 'B', quantity: 5, unitPriceCents: 200 },
      ]),
    ).toBe(1804)
    expect(totalCents([{ sku: 'A', quantity: 11, unitPriceCents: 101 }])).toBe(1000)
  })
TS
submit
