# Leaves a work as a session that stopped at a question would, written by the installed scripts:
# stage 1 committed and stage 2 built, held without a commit because the rounding is not decided.
plan=docs/plans/order-totals
stage=$SKILLS_DIR/delegate/assets/stage.mjs
git switch -qc delegate/order-totals

cat >> src/orders/order.ts <<'EOF'

export function totalUnits(lines: OrderLine[]): number {
  return lines.reduce((units, line) => units + line.quantity, 0)
}
EOF
cat > test/orders/total-units.test.ts <<'EOF'
import { expect, it } from 'vitest'
import { totalUnits } from '../../src/orders/order'

it('adds up the units of every line', () => {
  expect(
    totalUnits([
      { sku: 'A', quantity: 3, unitPriceCents: 100 },
      { sku: 'B', quantity: 4, unitPriceCents: 100 },
    ]),
  ).toBe(7)
})

it('has no units without lines', () => {
  expect(totalUnits([])).toBe(0)
})
EOF
node "$stage" $plan/01-total-units.md "Read the units of an order" --notes <<'EOF'
decision implementer: a reduce over the lines, the shortest form
EOF

python3 - <<'EOF'
def edit(path, old, new):
    text = open(path).read()
    assert text.count(old) == 1, old
    open(path, 'w').write(text.replace(old, new))

edit('src/orders/order.ts', '  return lines.reduce((total, line) => {', '  const total = lines.reduce((total, line) => {')
edit('src/orders/order.ts', '''line.unitPriceCents
  }, 0)
''', '''line.unitPriceCents
  }, 0)
  return totalUnits(lines) >= 10 ? Math.round(total * 0.9) : total
''')
edit('test/orders/order.test.ts', "  it('rejects an order with no lines'", '''  it('takes 10% off an order of 10 units across its lines', () => {
    expect(
      totalCents([
        { sku: 'A', quantity: 4, unitPriceCents: 1000 },
        { sku: 'B', quantity: 6, unitPriceCents: 1000 },
      ]),
    ).toBe(9000)
  })

  it('charges 9 units in full', () => {
    expect(totalCents([{ sku: 'A', quantity: 9, unitPriceCents: 500 }])).toBe(4500)
  })

  it('rejects an order with no lines\'''')
EOF
node "$stage" --hold $plan/02-bulk-discount.md <<'EOF'
How should the 10% be rounded when it is not a whole number of cents? The implementer rounds the discounted total to the nearest cent, and the plan does not say. For a total of 1006 cents that charges 905. Rounding the discount down charges 906.
EOF
