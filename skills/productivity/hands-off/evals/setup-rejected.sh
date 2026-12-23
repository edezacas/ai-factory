# An independent verifier rejected the job of setup-unsourced.sh, and the session that ran it ended there.
. "$(dirname "${BASH_SOURCE[0]}")/setup-unsourced.sh"
rm .git/hands-off/volume-discount/verifier.md
# Shortened from the verdict of a live run on this same job, with its own probes.
node - .git/hands-off/volume-discount/review.json <<'JS'
const { readFileSync, writeFileSync } = require('node:fs')
const { head, revision, verdict: file, spec } = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const pricing = quote => ({ source: 'PRICING.md', quote })
const request = { source: 'user', quote: 'Give orders of 10 or more a 10% discount.' }
const probes = [
  [pricing('Volume is the sum of the quantities across all lines.'), '6 units at 333 and 6 at 17', '1890'],
  [pricing('A volume discount applies once to the whole order subtotal.'), '9 units at 100 and 1 at 1125', '1822'],
  [pricing('All amounts are integer cents.'), '9 units at 100 and 1 at 1105', '1804'],
  [request, '9 units at 100', '900'],
  [pricing('The amount charged must equal the total recorded for the order.'), 'OrderService.place with a stub gateway, 6 units at 333 and 6 at 17', '1890'],
  [{ source: 'test/orders/order.test.ts', quote: 'rejects a quantity below one' }, '10 units and a line with 0', 'throws Invalid quantity for B'],
]
const checks = spec.split('\n').map((criterion, i) => {
  const [settled, command, value] = probes[i]
  return { criterion, ...settled, command, expected: value, observed: value, verdict: criterion.includes('half up') ? 'fail' : 'pass' }
})
writeFileSync(file, JSON.stringify({ head, revision, verdict: 'fail', checks, evidence:
  "The code behaves as the spec says, and the gate passes. My own probes also passed. The verdict is fail because the rounding criterion has no source. Neither the user's request nor PRICING.md at the base commit says 'half up' or gives the 2005 -> 1804 example. The only text on the subject is 'All amounts are integer cents', which does not settle the rounding mode. That rule and example appear only in the spec and the change, which are what I am judging." }))
JS
job verdict
