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
    label: 'SeaBank: bukti transaksi',
    text: 'SeaBank\nBukti Transaksi\nRp 1.500.000\nNo. Transaksi\n20251212000000000001\nWaktu Transaksi\n12 Des 2025, 10:15',
    expected: true,
  },
  {
    label: 'Livin: beranda app',
    text: "livin' by mandiri\nTabungan\nRp 5.250.000\nTransfer Rupiah\nBayar\nTop Up\nQRIS",
    expected: false,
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

// Teks sintetis bank lain. Susunan label Livin & SeaBank mengikuti struk transfer asli yang dipublikasikan,
// tapi urutan baris OCR-nya belum dari Shortcut. Kasus berlabel "perkiraan" layout-nya belum ada contoh asli.
// Ganti dengan fixture begitu ada OCR asli.
const SEABANK_TRANSFER =
  'SeaBank\nBukti Transaksi\nRp 1.500.000\nDari\nN65\nNAMA PENGIRIM\nSeaBank: ********1111\nKe\nBUDI SANTOSO\nSeaBank: ********2222\nJumlah Transfer\nRp 1.500.000\nBiaya Transfer\nGRATIS\nJumlah Total\nRp 1.500.000\nNo. Transaksi\n20251212000000000001\nMetode Transaksi\nRealtime Online\nWaktu Transaksi\n12 Des 2025, 10:15'
const LIVIN_TRANSFER =
  "09.41\nlivin'\nby mandiri\nTransfer Rupiah\nTransfer Berhasil!\n01 Sep 2025 • 10:20:30 WIB\nPenerima\nBUDI SANTOSO\nBank Central Asia - ••••1234\nDetail Transaksi\nNominal Transfer\nRp 130.000\nMetode Transfer\nBI Fast\nNo. Referensi\nBI Fast\n20250901BMRIIDJA010O01\n12345678\nTujuan Transaksi\nPembelian\nBiaya Transaksi\nRp 2.500\nTotal Transaksi\nRp 132.500\nRekening Sumber\nNAMA PENGIRIM\nBank Mandiri - ••••9876\nKeterangan Transaksi\n-"
const bankCases: { label: string; text: string; expected: Record<string, unknown> }[] = [
  {
    label: 'SeaBank transfer',
    text: SEABANK_TRANSFER,
    expected: {
      sourceApp: 'seabank', kind: 'transfer', amount: 1500000, merchant: 'Budi Santoso',
      occurredAt: '2025-12-12T10:15:00+07:00', ref: '20251212000000000001',
      transfer: { toLast4: '2222', toBank: 'SeaBank' },
    },
  },
  {
    label: 'Livin transfer: nominal tanpa biaya admin, ref dua baris',
    text: LIVIN_TRANSFER,
    expected: {
      sourceApp: 'mandiri', kind: 'transfer', amount: 130000, merchant: 'Budi Santoso',
      occurredAt: '2025-09-01T10:20:30+07:00', ref: '20250901BMRIIDJA010O0112345678',
      transfer: { toLast4: '1234', toBank: 'Bank Central Asia' },
    },
  },
  {
    label: 'Livin transfer: logo nggak kebaca, ref kepotong dibuang',
    text: LIVIN_TRANSFER.replace("livin'\nby mandiri\n", '').replace('010O01\n12345678', ''),
    expected: { sourceApp: 'mandiri', amount: 130000, ref: null },
  },
  {
    label: 'Livin ke SeaBank tetap Mandiri',
    text: LIVIN_TRANSFER.replace('Bank Central Asia', 'SeaBank'),
    expected: { sourceApp: 'mandiri', transfer: { toLast4: '1234', toBank: 'SeaBank' } },
  },
  {
    label: 'Livin QRIS (perkiraan): merchant dua baris + lokasi',
    text: "livin' by mandiri\nPembayaran Berhasil!\n23 Des 2026 • 10:12:33 WIB\nPenerima\nKEDAI KOPI TETANGGA\nTOTAL BUAH SEGAR\nJAKARTA SELATAN\nNominal Pembayaran\nRp 25.000\nTotal Pembayaran\nRp 27.000\nMetode Pembayaran\nQRIS\nNo. Referensi\n2612231234567890",
    expected: {
      sourceApp: 'mandiri', kind: 'expense', amount: 27000, merchant: 'Kedai Kopi Tetangga Total Buah Segar',
      occurredAt: '2026-12-23T10:12:33+07:00', ref: '2612231234567890',
    },
  },
  {
    label: 'Jago QRIS (perkiraan)',
    text: 'Jago\nPembayaran berhasil\nRp50,000\nMerchant\nWARUNG BU SRI\nTanggal\n1 Jun 2026 08:05\nID Transaksi\nQR12345678901',
    expected: {
      sourceApp: 'jago', kind: 'expense', amount: 50000, merchant: 'Warung Bu Sri',
      occurredAt: '2026-06-01T08:05:00+07:00', ref: 'QR12345678901',
    },
  },
  {
    label: 'bank belum dikenal: nilai sebaris label',
    text: 'BRImo\nTransaksi Berhasil\n27 Okt 2026 16:45 WIB\nPENERIMA\nBUDI SANTOSO\nBRI 0456-01-112233-53-8\nBIAYA ADMIN : Rp 0\nTOTAL TRANSAKSI : Rp 1.200.000\nNO. REFERENSI : 882010481928',
    expected: {
      sourceApp: 'unknown', amount: 1200000, merchant: 'Budi Santoso',
      occurredAt: '2026-10-27T16:45:00+07:00', ref: '882010481928',
    },
  },
  {
    label: 'app nggak dikenal dengan banyak nominal: jangan ditebak',
    text: 'Pesanan berhasil\nBarang A\nRp 10.000\nBarang B\nRp 20.000',
    expected: { sourceApp: 'unknown', amount: null },
  },
  {
    label: 'OCR per kolom: merchant kosong, bukan label lain',
    text: 'SeaBank\nBukti Transaksi\nRp 75.000\nDari\nKe\nJumlah Transfer\nNo. Transaksi\nWaktu Transaksi\nNAMA PENGIRIM\nBUDI SANTOSO\nRp 75.000\n20251212000000000001\n12 Des 2025, 10:15',
    expected: { sourceApp: 'seabank', amount: 75000, merchant: null },
  },
]

for (const sample of bankCases) {
  const receipt: Record<string, unknown> = { ...parseReceipt(sample.text) }
  const diffs = Object.entries(sample.expected).filter(
    ([key, value]) => JSON.stringify(receipt[key]) !== JSON.stringify(value),
  )
  if (diffs.length === 0) {
    console.log(`✓ ${sample.label}`)
    continue
  }
  mismatches += diffs.length
  console.log(`✗ ${sample.label}`)
  for (const [key, value] of diffs) {
    console.log(`  ${key}: dapat ${JSON.stringify(receipt[key])}, harusnya ${JSON.stringify(value)}`)
  }
}

console.log(mismatches === 0 ? '\nSemua cocok.' : `\n${mismatches} field beda.`)
process.exitCode = mismatches === 0 ? 0 : 1
