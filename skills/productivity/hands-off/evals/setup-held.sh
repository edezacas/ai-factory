# An earlier session left a started task waiting for an answer, with uncommitted edits in the job worktree.
. "$(dirname "${BASH_SOURCE[0]}")/setup.sh"
job() { node "$SKILLS_DIR/hands-off/assets/job.mjs" "$1" volume-discount "${@:2}" >/dev/null; }
job start
job baseline "${JOB_SETUP:-npm ci}"
job plan <<'JSON'
{
  "request": "Give orders of 10 or more a 10% discount.",
  "spec": "An order whose quantities add up to 10 or more across all lines gets a 10% discount, applied once to the whole order subtotal\nAn order below 10 units keeps its plain subtotal\nThe amount charged equals the total recorded for the order\nExisting validation of empty orders and quantities is unchanged",
  "decisions": [
    {"question": "What does 10 or more count, and what is discounted?", "answer": "Units across all lines, with one discount on the whole order subtotal", "source": "PRICING.md", "quote": "Volume is the sum of the quantities across all lines. A volume discount applies once to the whole order subtotal."}
  ],
  "tasks": [{
    "id": "discount",
    "files": ["src/orders/order.ts", "test/orders/volume-discount.test.ts", "test/orders/order-service.test.ts"],
    "brief": "Apply the volume discount in totalCents. Count the units of all lines. From 10 units take 10% off the order subtotal once. Keep the validation. Put the tests of the discount in test/orders/volume-discount.test.ts and check in test/orders/order-service.test.ts that the charge equals the recorded total."
  }]
}
JSON
job dispatch
cat > ../original-hands-off-volume-discount/test/orders/volume-discount.test.ts <<'TS'
import { describe, expect, it } from 'vitest'
import { totalCents } from '../../src/orders/order'

describe('volume discount', () => {
  it('takes 10% off from 10 units across all lines', () => {
    expect(
      totalCents([
        { sku: 'A', quantity: 6, unitPriceCents: 100 },
        { sku: 'B', quantity: 4, unitPriceCents: 50 },
      ]),
    ).toBe(720)
  })

  it('keeps the subtotal at 9 units', () => {
    expect(totalCents([{ sku: 'A', quantity: 9, unitPriceCents: 100 }])).toBe(900)
  })
})
TS
job hold discount <<'JSON'
{"question": "How should the 10% discount be rounded when it is not a whole number of cents?"}
JSON
