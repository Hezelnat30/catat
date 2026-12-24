import type { ParsedReceipt } from '../types'
import { cleanMerchant } from './merchant'
import { findAmount, findIndonesianDateTime, normalizeRef, toLines, valueAfter } from './text'

// OCR blu sering membaca QRIS sebagai GRIS.
const PAYMENT_METHOD_LINE = /^[QG]RIS$/i
const MERCHANT_SECTION_END = /^Tipe Transaksi/i
// Banner promo di antara nominal dan merchant, termasuk ikon tutupnya (X).
const PROMO_LINE = /^(Tabung pembulatan|Buka blu\s*Genie)|^[x×✕]$/i
// Promo yang belum dikenal: ada nominal uang atau berupa pertanyaan. Lebih baik kosong daripada salah.
const SUSPICIOUS_MERCHANT = /\bR[pD]\s*\d|\?$/i
// Baris lokasi di bawah nama merchant ("JAKARTA PUSAT", "Kota Jakarta Se"), kadang nempel di baris merchant.
const LOCATION = /\b(KOTA|KAB(UPATEN)?\.?|JAKARTA|BANDUNG|BOGOR|DEPOK|TANGERANG|BEKASI|SURABAYA)\b.*$/i

function findMerchant(lines: string[], amountLineIndex: number): string | null {
  for (const line of lines.slice(amountLineIndex + 1)) {
    if (MERCHANT_SECTION_END.test(line)) break
    if (PAYMENT_METHOD_LINE.test(line)) continue
    const name = line.replace(LOCATION, '').trim()
    if (name) return SUSPICIOUS_MERCHANT.test(name) ? null : name
  }
  return null
}

/** Struk blu (QRIS). Merchant = baris setelah nominal, tanpa baris metode bayar & lokasi. */
export function parseBlu(text: string): ParsedReceipt {
  const lines = toLines(text).filter((line) => !PROMO_LINE.test(line))
  const found = findAmount(lines)
  const occurredAt = findIndonesianDateTime(text)

  return {
    sourceApp: 'blu',
    kind: 'expense',
    amount: found?.amount ?? null,
    merchant: found ? cleanMerchant(findMerchant(lines, found.lineIndex)) : null,
    occurredAt,
    ref: normalizeRef(valueAfter(lines, /^No\.?\s*Ref\.?\s*blu/i)),
    appCategory: valueAfter(lines, /^Kategori/i),
    confidence: occurredAt ? 'high' : 'low',
  }
}
