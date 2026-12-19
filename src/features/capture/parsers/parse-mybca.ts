import { BI_FAST_FEE } from '@/constants/app'
import type { ParsedReceipt } from '../types'
import { cleanMerchant } from './merchant'
import { findAmount, findEnglishDateTime, multilineValueAfter, normalizeRef, toLines, valueAfter } from './text'

/** Sesama BCA gratis. Nama persis, karena `BLU BY BCA DIGITAL` itu bank lain. */
function guessTransferFee(bank: string | null): number {
  if (!bank) return 0
  return /^(BCA|BANK CENTRAL ASIA)$/i.test(bank.trim()) ? 0 : BI_FAST_FEE
}

const END_OF_DETAILS = /^(View Details|Done|Source of Fund)$/i

/**
 * Struk myBCA. Varian yang dikenal (fixtures):
 * - QRIS: `Payment to` + `RRN`
 * - Transfer antar rekening: `Beneficiary Name` + `Beneficiary Account No.`
 * - Virtual Account (top up e-wallet): `Product Name`, tanpa ref per transaksi
 * - PLN prabayar: `PLN Product Type` + `Reference No.`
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
      valueAfter(lines, /^PLN Product Type/i),
  )

  // Nomor VA itu tetap per pelanggan, jadi bukan ref transaksi.
  const ref = normalizeRef(valueAfter(lines, /^RRN/) ?? valueAfter(lines, /^Reference No\.?/i))

  const accountNo = isTransfer ? valueAfter(lines, /^Beneficiary Account No\.?/i) : null
  const toLast4 = accountNo?.replace(/\D/g, '').slice(-4) || null
  const toBank = isTransfer ? valueAfter(lines, /^Beneficiary Bank/i) : null
  const fee = isTransfer ? guessTransferFee(toBank) : 0

  return {
    sourceApp: 'mybca',
    kind: isTransfer ? 'transfer' : 'expense',
    amount,
    merchant,
    occurredAt,
    ref,
    appCategory: null,
    // Fee nggak ada di struk (cuma di mutasi), jadi ditebak dari bank tujuan.
    ...(isTransfer ? { transfer: { toLast4, toBank, fee } } : {}),
    confidence: occurredAt ? 'high' : 'low',
  }
}
