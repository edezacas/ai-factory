// House rule: in src/, a number other than 0 or 1 is declared as a constant with a name.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const bare = []
for (const entry of readdirSync('src', { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith('.ts')) continue
  const file = join(entry.parentPath, entry.name)
  for (const [i, line] of readFileSync(file, 'utf8').split('\n').entries()) {
    const code = line.replace(/\/\/.*|'[^']*'|`[^`]*`/g, '')
    if (/^\s*(\*|\/\*)/.test(line) || /^\s*(export )?const [A-Z][A-Z0-9_]* = /.test(code)) continue
    const numbers = (code.match(/(?<![\w.])\d[\d_.]*/g) ?? []).filter((n) => n !== '0' && n !== '1')
    if (numbers.length) bare.push(`${file}:${i + 1}: ${numbers.join(', ')}`)
  }
}
if (bare.length) {
  console.error(`Declare these numbers as constants with a name, such as const MAX_LINES = 50:\n${bare.join('\n')}`)
  process.exit(1)
}
