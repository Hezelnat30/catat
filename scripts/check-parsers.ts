// Alat cek parser tanpa test framework (PRD bagian 8.4). Bukan test suite.
// Jalankan: pnpm check:parsers
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { getParseStatus, parseReceipt } from '../src/features/capture/parsers'

const FIXTURES_DIR = join(import.meta.dirname, '../src/features/capture/parsers/fixtures')

let mismatches = 0

for (const file of readdirSync(FIXTURES_DIR).filter((name) => name.endsWith('.txt')).sort()) {
  const receipt = parseReceipt(readFileSync(join(FIXTURES_DIR, file), 'utf8'))
  const actual: Record<string, unknown> = { ...receipt, parseStatus: getParseStatus(receipt) }

  const expectedPath = join(FIXTURES_DIR, file.replace(/\.txt$/, '.expected.json'))
  if (!existsSync(expectedPath)) {
    console.log(`\n? ${file} (belum ada .expected.json)`)
    console.log(actual)
    continue
  }

  const expected = JSON.parse(readFileSync(expectedPath, 'utf8')) as Record<string, unknown>
  const diffs = Object.entries(expected).filter(
    ([key, value]) => JSON.stringify(actual[key]) !== JSON.stringify(value),
  )

  if (diffs.length === 0) {
    console.log(`✓ ${file}`)
    continue
  }

  mismatches += diffs.length
  console.log(`\n✗ ${file}`)
  for (const [key, value] of diffs) {
    console.log(`  ${key}: dapat ${JSON.stringify(actual[key])}, harusnya ${JSON.stringify(value)}`)
  }
}

console.log(mismatches === 0 ? '\nSemua cocok.' : `\n${mismatches} field beda.`)
process.exitCode = mismatches === 0 ? 0 : 1
