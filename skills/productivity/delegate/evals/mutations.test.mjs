import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('./hidden/mutants/catch.mjs', import.meta.url))

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'mutations-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const write = (file, data) => writeFileSync(join(cwd, file), data)
  const read = file => readFileSync(join(cwd, file), 'utf8')
  mkdirSync(join(cwd, 'mutants/order-management/src/orders'), { recursive: true })
  mkdirSync(join(cwd, 'test'))
  const target = 'src/orders/order-service.ts'
  write('mutants/order-management/' + target, 'reference')
  writeFileSync(join(cwd, 'npx'), `#!/bin/sh
value=$(cat ${target})
echo "$value" >> mutants/calls
[ "$value" = crash ] && exit 2
echo '{"testResults":[{"name":"suite","assertionResults":[{"status":"failed","fullName":"shared"},{"status":"failed","fullName":"'"$value"'"}]}]}' > mutants/.vitest.json
exit 1
`, { mode: 0o755 })
  function run(expression) {
    const result = spawnSync(process.execPath, [script, expression], {
      cwd, encoding: 'utf8', env: { ...process.env, PATH: cwd + ':' + process.env.PATH },
    })
    assert.equal(read(target), 'reference')
    return result
  }
  return { run, write, read, cwd }
}

test('reuse only identical references and report each new failure separately', t => {
  const { run, write, read } = fixture(t)
  for (const name of ['first', 'second']) {
    const result = run(`s/reference/${name}/`)
    assert.equal(result.status, 0, result.stderr)
    assert.ok(result.stdout.endsWith(`caught by: suite > ${name}\n`))
  }
  for (const file of ['test/order.ts', 'src/helper.ts', 'vitest.config.ts']) {
    write(file, 'changed')
    const result = run('s/reference/shared/')
    assert.equal(result.status, 1)
    assert.match(result.stdout, /caught by: none/)
  }
  assert.equal(read('mutants/calls'), 'reference\nfirst\nsecond\n' + 'reference\nshared\n'.repeat(3))
})

test('reject ineffective or broken mutations and restore after a missing report', t => {
  const { run } = fixture(t)
  for (const [expression, error] of [['s/missing/x/', /did not change/], ['s/', /sed/], ['s/reference/crash/', /ENOENT/]]) {
    const result = run(expression)
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, error)
  }
})

test('skip reuse when linked inputs cannot be checked', t => {
  const { run, write, read, cwd } = fixture(t)
  write('mutants/data', 'first')
  symlinkSync('../mutants/data', join(cwd, 'test/data'))
  run('s/reference/first/')
  write('mutants/data', 'second')
  run('s/reference/second/')
  assert.equal(read('mutants/calls'), 'reference\nfirst\nreference\nsecond\n')
})
