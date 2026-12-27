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

// Teks sintetis (bukan OCR asli): bentuk umum layar, buat menjaga arah aturan hasReceiptEvidence.
// Kalau ada teks OCR asli dari Shortcut, tambahkan di sini dengan label "asli".
const evidenceCases = [
  {
    label: 'generic receipt signals',
    text: 'Kopi Kenangan\n20/12/2026\nTotal Rp 25.000',
    expected: true,
  },
  {
    label: 'bank lain: transfer berhasil + no. referensi',
    text: "Livin' by mandiri\nTransfer Berhasil\nRp 150.000\n23 Des 2026 • 10:12:33 WIB\nPenerima\nBUDI SANTOSO\nNo. Referensi\n2312261012330001\nBagikan",
    expected: true,
  },
  {
    label: 'bank lain: QRIS dengan nomor referensi, tanpa kata berhasil',
    text: 'Pembayaran QRIS\nRp25.000\nMerchant\nKOPI SUSU TETANGGA\nNomor Referensi\n123456789',
    expected: true,
  },
  {
    label: 'bank lain: format IDR bahasa Inggris',
    text: 'Transaction Successful\nIDR 50,000.00\n23 Dec 2026 08:00\nReference No\n998877',
    expected: true,
  },
  {
    label: 'non-receipt screenshot text',
    text: 'Home\nMessages\nCuaca cerah\n10:45',
    expected: false,
  },
  {
    label: 'Play Store app gratis',
    text: 'Google Play\nInstagram\nInstagram\n4,3★\n10 jt ulasan\n1 M+\nDownload\nInstal\nTentang aplikasi ini',
    expected: false,
  },
  {
    label: 'Play Store app berbayar',
    text: 'Minecraft\nMojang Studios\n4,6★\n5 jt ulasan\nRp 99.000\nBeli\nTentang game ini\nDiperbarui pada 12 Des 2026',
    expected: false,
  },
  {
    label: 'Instagram feed dengan promo',
    text: 'Instagram\nraisa6690\nDisukai oleh john dan 12.345 lainnya\nDiskon sampai Rp 50.000 buat pembayaran pakai QRIS!\n2 hari yang lalu\nLihat semua 120 komentar',
    expected: false,
  },
  {
    label: 'Instagram profil',
    text: 'raisa6690\n1.234 postingan\n12,3 jt pengikut\n567 mengikuti\nIkuti\nKirim pesan',
    expected: false,
  },
  {
    label: 'iklan "berhasil hemat"',
    text: 'Bersponsor\nBerhasil hemat Rp 50.000!\nSuka\nKomentar\nBagikan\nIkuti',
    expected: false,
  },
  {
    label: 'halaman produk e-commerce',
    text: 'Sepatu Lari Pria\nRp 350.000\n4.8 (2,1 rb ulasan)\nTerjual 5 rb+\nBeli Sekarang\n+ Keranjang',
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

// Teks sintetis: watermark BCA yang kebaca OCR di sela detail struk myBCA.
const QRIS_HEAD = 'BCA\nQRIS Payment Successful\n27 Dec 2026 10:38:47\nIDR 44,000.00\n'
const merchantCases = [
  {
    label: 'myBCA: watermark sebelum merchant dua baris',
    text: 'Payment to\nBCA\nMARIA LAUNDRY\nBUKIT DURI\nAcquirer\nBRI\nRRN\n268580573',
    merchant: 'Maria Laundry Bukit Duri',
    ref: '268580573',
  },
  {
    label: 'myBCA: watermark di tengah merchant dan sebelum RRN',
    text: 'Payment to\nWARUNG BU\nS BCA\nSRI JAYA\nAcquirer\nBRI\nRRN\nBCA\n268580573',
    merchant: 'Warung Bu Sri Jaya',
    ref: '268580573',
  },
  {
    label: 'myBCA: merchant yang memang mengandung BCA',
    text: 'Payment to\nKANTIN BCA\nAcquirer\nBCA\nRRN\n268580573',
    merchant: 'Kantin BCA',
    ref: '268580573',
  },
  {
    label: 'myBCA: OCR per kolom, nama merchant jangan jadi ref',
    text: 'Payment to\nAcquirer\nRRN\nTOKO ABADI\nBRI\n268580573',
    merchant: null,
    ref: null,
  },
]

for (const sample of merchantCases) {
  const { merchant, ref } = parseReceipt(QRIS_HEAD + sample.text)
  if (merchant === sample.merchant && ref === sample.ref) {
    console.log(`✓ ${sample.label}`)
  } else {
    mismatches += 1
    console.log(`✗ ${sample.label}: dapat ${merchant} / ${ref}`)
  }
}

console.log(mismatches === 0 ? '\nSemua cocok.' : `\n${mismatches} field beda.`)
process.exitCode = mismatches === 0 ? 0 : 1
