// Alat cek parser tanpa test framework (PRD bagian 8.4). Bukan test suite.
// Jalankan: pnpm check:parsers
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { getParseStatus, hasReceiptEvidence, parseReceipt } from '../src/features/capture/parsers'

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

const evidenceCases = [
  {
    label: 'generic receipt signals',
    text: 'Kopi Kenangan\n20/12/2026\nTotal Rp 25.000',
    expected: true,
  },
  {
    label: 'non-receipt screenshot text',
    text: 'Home\nMessages\nCuaca cerah\n10:45',
    expected: false,
  },
]

for (const sample of evidenceCases) {
  const actual = hasReceiptEvidence(sample.text, parseReceipt(sample.text))
  if (actual === sample.expected) {
    console.log(`✓ ${sample.label}`)
  } else {
    mismatches += 1
    console.log(`✗ ${sample.label}: dapat ${actual}, harusnya ${sample.expected}`)
  }
}

console.log(mismatches === 0 ? '\nSemua cocok.' : `\n${mismatches} field beda.`)
process.exitCode = mismatches === 0 ? 0 : 1
