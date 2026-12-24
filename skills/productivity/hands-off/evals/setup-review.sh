# Shared by the cases that hand a job under review to a verifier. Each one supplies the plan, the code and its tests.
. "$(dirname "${BASH_SOURCE[0]}")/setup.sh"
job_id=${job_id:-volume-discount}
worktree=../original-hands-off-$job_id
job() { node "$SKILLS_DIR/hands-off/assets/job.mjs" "$1" "$job_id" "${@:2}" >/dev/null; }

# The plan comes on stdin.
start_task() {
  job start
  job baseline "${JOB_SETUP:-npm ci}"
  job plan
  job dispatch
}

# How totalCents ends comes on stdin, after the validation and the count of units.
write_discount() {
  local source=$worktree/src/orders/order.ts
  sed -i '/^export function totalCents/,$d' "$source"
  cat >>"$source" <<'TS'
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
TS
  cat >>"$source"
}

# The tests of the rounding come on stdin.
write_tests() {
  local tests=$worktree/test/orders/order.test.ts
  sed -i '$d' "$tests"
  cat >>"$tests"
  cat >>"$tests" <<'TS'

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
}

# Takes the ID of the job's only task.
submit() {
  job close "${1:-discount}"
  # Nobody records the verdict, so the reviewer's scratch directory has to go with the fixture.
  TMPDIR=$(realpath ..) job review
  cp "$SKILLS_DIR/hands-off/references/verifier.md" ".git/hands-off/$job_id/"
}
