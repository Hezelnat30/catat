import type { ParsedReceipt, SourceApp } from '../types'
import { findBankCode } from './banks'
import { cleanMerchant, isLocationLine } from './merchant'
import { findAmount, findDateTime, toLines } from './text'

/**
 * Parser struk berbasis label umum, bukan posisi baris per app. Layout yang jadi acuan:
 * - Livin' by Mandiri (transfer): `Penerima`, `Nominal Transfer`, `Total Transaksi`, `Rekening Sumber`
 * - SeaBank (transfer): `Dari`, `Ke`, `Jumlah Transfer`, `No. Transaksi`, `Waktu Transaksi`
 * App lain (Jago, BRImo, dst.) kebaca sejauh labelnya sama. Yang ragu dibiarkan kosong, bukan ditebak.
 */
const SOURCE = /^(?:rekening sumber|sumber (?:dana|rekening)|dari(?: rekening)?|from|source of funds?)/i
const RECIPIENT =
  /^(?:(?:nama )?merchant(?! ?(?:id|pan|city|location))(?: name)?|nama (?:penerima|toko|tujuan)|penerima|pembayaran ke|bayar ke|dibayar ke|kepada|ke|rekening tujuan|tujuan(?! transaksi)|recipient|paid to|to)/i
const PRINCIPAL = /^(?:nominal(?: (?:transfer|transaksi|pembayaran))?|jumlah(?: (?:transfer|transaksi|pembayaran))?|amount|transfer amount)/i
const TOTAL = /^(?:jumlah total|total(?: (?:transaksi|pembayaran|bayar|debet|transfer|amount|payment))?)/i
const REFERENCE =
  /^(?:(?:no\.?|nomor) ?(?:ref(?:erensi)?|transaksi)\.?|(?:id|kode) transaksi|transaction id|ref(?:erence)?\.? ?(?:no\.?|number|id)|rrn)/i
const OTHER =
  /^(?:biaya(?: (?:transfer|transaksi|admin|layanan))?|(?:metode|jenis|tipe|tujuan|detail|rincian|keterangan|status|waktu|tanggal|informasi) ?(?:transfer|transaksi|pembayaran)?|jam|catatan|berita|pesan|acquirer|penerbit|issuer|(?:id )?merchant(?: (?:id|pan|city|location))?|terminal id|customer pan|bagikan|selesai|kembali|unduh|simpan|date|time|fee|admin fee|notes?|share|done)/i

/** Label yang cukup jelas untuk nilainya ditulis sebaris tanpa titik dua ("Penerima BUDI"). */
const INLINE_VALUE_LABEL = /^(?:nama |merchant|penerima|no\.?\b|nomor|id |kode|rrn|ref|transaction id|biaya|metode|jenis|tipe|tujuan transaksi)/i

/**
 * Nilai sebaris kalau `line` memang label, `''` kalau nilainya di baris berikutnya, `null` kalau bukan label.
 * Ketat supaya "KEDAI KOPI" atau "TOTAL BUAH SEGAR" nggak dikira label `Ke` / `Total`.
 */
function readLabel(line: string, label: RegExp): string | null {
  const match = label.exec(line)
  if (!match) return null
  const rest = line.slice(match[0].length)
  if (!rest.trim()) return ''
  if (/^\s*:/.test(rest)) return rest.replace(/^\s*:\s*/, '')
  if (!/^\s/.test(rest)) return null
  const isValue = INLINE_VALUE_LABEL.test(line) || /^\s+(?:IDR|R[pPD]|\d)/.test(rest)
  return isValue ? rest.trim() : null
}

const ALL_LABELS = [SOURCE, RECIPIENT, PRINCIPAL, TOTAL, REFERENCE, OTHER]

function isLabel(line: string): boolean {
  return ALL_LABELS.some((label) => readLabel(line, label) !== null)
}

/** Baris-baris nilai sebuah label, sampai label berikutnya. */
function sectionAfter(lines: string[], label: RegExp): string[] {
  for (const [index, line] of lines.entries()) {
    const inline = readLabel(line, label)
    if (inline === null) continue
    const following = lines.slice(index + 1)
    const end = following.findIndex(isLabel)
    const section = [inline, ...(end === -1 ? following : following.slice(0, end))].filter(Boolean)
    if (section.length > 0) return section
  }
  return []
}

/** `Bank Central Asia - ••••1234`, `SeaBank: ********7795`, atau nomor rekening saja. */
function isAccountLine(line: string): boolean {
  if (/^[\d\s*•.xX-]{6,}$/.test(line)) return true
  if (!findBankCode(line)) return /^(?:.{0,2}\s)?bank\b.*(?:[-:]|\d{3,})/i.test(line)
  return /[*•.]{2,}|\d{3,}|\s-|:/.test(line) || /^(?:PT\.?\s+)?(?:BANK\s+)?[\p{L}]+(?:\s+(?:CENTRAL ASIA|INDONESIA|DIGITAL|TBK))?$/iu.test(line)
}

/** Sisa ikon/avatar yang kebaca OCR: `S`, `N65`. */
function isIconNoise(line: string): boolean {
  return line.length <= 2 || (line.length <= 4 && /\d/.test(line))
}

function readRecipient(lines: string[]): { name: string | null; toBank: string | null; toLast4: string | null } {
  const section = sectionAfter(lines, RECIPIENT)
  const accountIndex = section.findIndex((line, index) => index > 0 && isAccountLine(line))
  const accountLines = accountIndex === -1 ? [] : section.slice(accountIndex).filter(isAccountLine)
  const candidates = (accountIndex === -1 ? section : section.slice(0, accountIndex))
    .filter((line, index) => index === 0 || !isLocationLine(line))
    .filter((line) => !findAmount([line]))
  const names = candidates.filter((line) => !isIconNoise(line))

  const bankLine = accountLines.find((line) => findBankCode(line) || /\bbank\b/i.test(line))
  const digits = accountLines.map((line) => /(\d{4})\D*$/.exec(line)?.[1]).find(Boolean)
  return {
    // Nama bisa kepotong, tapi lebih dari 3 baris berarti batas bagiannya nggak kebaca.
    name: (names.length > 0 ? names : candidates).slice(0, 3).join(' ') || null,
    toBank: bankLine?.replace(/\s*[-:–].*$|[\s*•.]*\d{3,}.*$/, '').replace(/^\W+/, '').trim() || null,
    toLast4: digits ?? null,
  }
}

function amountAfter(lines: string[], label: RegExp): number | null {
  return findAmount(sectionAfter(lines, label).slice(0, 2))?.amount ?? null
}

/** Nominal tanpa label cuma dipakai kalau nggak ambigu: app dikenal, atau satu-satunya angka di layar. */
function fallbackAmount(lines: string[], sourceApp: SourceApp): number | null {
  const amounts = new Set(lines.map((line) => findAmount([line])?.amount).filter((amount) => amount !== undefined))
  if (sourceApp === 'unknown' && amounts.size > 1) return null
  return findAmount(lines)?.amount ?? null
}

/**
 * Ref yang kepotong ke beberapa baris digabung. Ref BI-FAST diawali tanggal + kode bank yang sama untuk
 * semua transaksi hari itu, jadi yang kebaca sebagian dibuang: kalau dipakai, transaksi lain dikira duplikat.
 */
function readRef(lines: string[]): string | null {
  const ref = sectionAfter(lines, REFERENCE)
    .slice(0, 4)
    .map((line) => line.replace(/[\s-]+/g, '').toUpperCase())
    .filter((part) => /^(?=.*\d)[A-Z0-9]+$/.test(part))
    .join('')
  if (ref.length < 8) return null
  if (/^\d{8}[A-Z]{8}/.test(ref) && ref.length < 24) return null
  return ref
}

const LABELED_APPS: Record<string, SourceApp> = { mandiri: 'mandiri', seabank: 'seabank', jago: 'jago' }
const HEADER_BRANDS: [RegExp, SourceApp][] = [
  [/^\W*livin\b|^by mandiri$/i, 'mandiri'],
  [/^(?:\S{1,2}\s+)?sea\s?bank$/i, 'seabank'],
  [/^(?:\S{1,2}\s+)?(?:bank\s+)?jago$/i, 'jago'],
]

/** App dari rekening sumber atau logo di atas. Nama bank di bagian penerima sengaja nggak dilihat. */
export function detectLabeledApp(text: string): SourceApp | null {
  const lines = toLines(text)
  const sourceBank = sectionAfter(lines, SOURCE)
    .slice(0, 4)
    .filter(isAccountLine)
    .map(findBankCode)
    .find(Boolean)
  if (sourceBank) return LABELED_APPS[sourceBank] ?? null

  const headerEnd = lines.findIndex((line) => isLabel(line) || findAmount([line]))
  const header = lines.slice(0, headerEnd === -1 ? 8 : Math.min(headerEnd, 8))
  return HEADER_BRANDS.find(([pattern]) => header.some((line) => pattern.test(line)))?.[1] ?? null
}

export function parseLabeled(text: string, sourceApp: SourceApp): ParsedReceipt {
  const lines = toLines(text)
  const occurredAt = findDateTime(text)
  const recipient = readRecipient(lines)
  const isPayment = /\b[QG]RIS\b|\bmerchant\b|virtual account|top\s?up|isi saldo/i.test(text)
  const isTransfer = !isPayment && /\btransfer\b/i.test(text)

  // Transfer: nominal tanpa biaya admin, supaya saldo rekening tujuan pas. Pembayaran: total yang dibayar.
  const [first, second] = isTransfer ? [PRINCIPAL, TOTAL] : [TOTAL, PRINCIPAL]
  const amount = amountAfter(lines, first) ?? amountAfter(lines, second) ?? fallbackAmount(lines, sourceApp)

  return {
    sourceApp,
    kind: amount === null ? 'unknown' : isTransfer ? 'transfer' : 'expense',
    amount,
    merchant: cleanMerchant(recipient.name),
    occurredAt,
    ref: readRef(lines),
    appCategory: null,
    ...(isTransfer ? { transfer: { toLast4: recipient.toLast4, toBank: recipient.toBank } } : {}),
    confidence: occurredAt && sourceApp !== 'unknown' ? 'high' : 'low',
  }
}
