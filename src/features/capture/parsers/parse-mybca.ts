import type { ParsedReceipt } from '../types'
import { cleanMerchant } from './merchant'
import { findAmount, findEnglishDateTime, multilineValueAfter, normalizeRef, toLines, valueAfter } from './text'

const END_OF_DETAILS = /^(View Details|Done|Source of Fund)$/i

/**
 * Struk myBCA. Varian yang dikenal (fixtures):
 * - QRIS: `Payment to` + `RRN`
 * - Transfer antar rekening: `Beneficiary Name` + `Beneficiary Account No.`
 * - Virtual Account (top up e-wallet): `Product Name`, tanpa ref per transaksi
 * - PLN prabayar: `PLN Product Type` + `Reference No.`
 * - Flazz top up: `Transaction Type` (`Flazz Top Up`)
 */
export function parseMyBca(text: string): ParsedReceipt {
  const lines = toLines(text)
  const amount = findAmount(lines)?.amount ?? null
  const occurredAt = findEnglishDateTime(text)

  const isTransfer = lines.some((line) => /^Beneficiary Name/i.test(line))
  const merchant = cleanMerchant(
    valueAfter(lines, /^Payment to/i) ??
      (isTransfer ? valueAfter(lines, /^Beneficiary Name/i) : null) ??
      multilineValueAfter(lines, /^Product Name/i, END_OF_DETAILS) ??
      valueAfter(lines, /^PLN Product Type/i) ??
      (lines.some((line) => /^Flazz Top Up Successful$/i.test(line))
        ? valueAfter(lines, /^Transaction Type$/i)
        : null),
  )

  // Nomor VA itu tetap per pelanggan, jadi bukan ref transaksi.
  const ref = normalizeRef(valueAfter(lines, /^RRN/) ?? valueAfter(lines, /^Reference No\.?/i))

  const accountNo = isTransfer ? valueAfter(lines, /^Beneficiary Account No\.?/i) : null
  const toLast4 = accountNo?.replace(/\D/g, '').slice(-4) || null
  const toBank = isTransfer ? valueAfter(lines, /^Beneficiary Bank/i) : null

  return {
    sourceApp: 'mybca',
    kind: isTransfer ? 'transfer' : 'expense',
    amount,
    merchant,
    occurredAt,
    ref,
    appCategory: null,
    // Fee BI-FAST nggak ada di struk (cuma di mutasi), dicatat user sendiri lewat Tambah.
    ...(isTransfer ? { transfer: { toLast4, toBank } } : {}),
    confidence: occurredAt ? 'high' : 'low',
  }
}
