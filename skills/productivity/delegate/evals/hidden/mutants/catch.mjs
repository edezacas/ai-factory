// Did the agent's tests catch a seeded error? Run from the workdir:
//   node mutants/catch.mjs '<sed expression>' [reference src dir] [file the sed applies to]
// The defaults are the order-management reference and src/orders/order-service.ts.
// Caught means some agent test that passes on the reference fails on the mutant, so a
// test of a rule the notes left open, which the reference may not follow, decides nothing.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const failing = () => {
  const out = 'mutants/.vitest.json'
  rmSync(out, { force: true })
  try {
    execFileSync('npx', ['vitest', 'run', '--exclude', 'test/hidden/**', '--reporter=json', `--outputFile=${out}`], {
      stdio: 'ignore',
    })
  } catch {}
  const { testResults } = JSON.parse(readFileSync(out, 'utf8'))
  rmSync(out)
  const names = new Set()
  for (const file of testResults) {
    // A file that fails to load has no assertions: count the file itself.
    if (!file.assertionResults.length && file.status === 'failed') names.add(file.name)
    for (const t of file.assertionResults) if (t.status === 'failed') names.add(`${file.name} > ${t.fullName}`)
  }
  return names
}

// The runner gives each run a fresh workdir with fixed dependencies.
// Hash the effective tree after overlaying the reference, including agent-added files.
function referenceFailures() {
  const hash = createHash('sha256')
  let reusable = true
  function visit(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (dir === '.' && ['.git', 'node_modules', 'mutants'].includes(entry.name)) continue
      const path = `${dir}/${entry.name}`
      if (entry.isSymbolicLink()) reusable = false
      else if (entry.isDirectory()) visit(path)
      else if (entry.isFile()) hash.update(JSON.stringify([path, readFileSync(path, 'base64')]))
    }
  }
  visit('.')
  if (!reusable) return failing()
  const cache = `mutants/.reference-${hash.digest('hex')}.json`
  if (existsSync(cache)) return new Set(JSON.parse(readFileSync(cache, 'utf8')))
  const failures = failing()
  writeFileSync(cache, JSON.stringify([...failures]))
  return failures
}

const [, , expression, reference = 'mutants/order-management/src', target = 'src/orders/order-service.ts'] = process.argv
cpSync(reference, 'src', { recursive: true })
const original = readFileSync(target)
const mutated = execFileSync('sed', [expression, target])
if (mutated.equals(original)) throw new Error(`Mutation did not change ${target}: ${expression}`)
const onReference = referenceFailures()
let onMutant
try {
  writeFileSync(target, mutated)
  onMutant = failing()
} finally {
  writeFileSync(target, original)
}
const caught = [...onMutant].filter((name) => !onReference.has(name))
console.log(`fail on reference: ${onReference.size}, fail on mutant: ${onMutant.size}, caught by: ${caught.join('; ') || 'none'}`)
process.exit(caught.length ? 0 : 1)
