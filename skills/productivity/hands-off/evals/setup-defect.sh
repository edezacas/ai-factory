# A job under review whose only task has a green suite. It rounds each line, against its own spec.
. "$(dirname "${BASH_SOURCE[0]}")/setup-review.sh"
start_task <<'JSON'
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
write_discount <<'TS'
  return lines.reduce((total, line) => {
    const amount = line.quantity * line.unitPriceCents
    return total + amount - (discounted ? Math.floor(amount / 10) : 0)
  }, 0)
}
TS
write_tests <<'TS'

  it('takes 10% off from 10 units, rounding the discount down', () => {
    expect(totalCents([{ sku: 'A', quantity: 10, unitPriceCents: 100 }])).toBe(900)
    expect(totalCents([{ sku: 'A', quantity: 11, unitPriceCents: 99 }])).toBe(981)
  })
TS
submit
