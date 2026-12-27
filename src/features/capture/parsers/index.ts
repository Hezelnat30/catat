import type { ParseStatus, ParsedReceipt, SourceApp } from '../types'
import { parseBlu } from './parse-blu'
import { detectLabeledApp, parseLabeled } from './parse-labeled'
import { parseMyBca } from './parse-mybca'

export { findBankCode } from './banks'
export { hasReceiptEvidence } from './evidence'
export { toMerchantKey } from './merchant'
export { parseWithAI } from './parse-with-ai'

/**
 * Deteksi app dari penanda teks (PRD bagian 8.1). Logo / rekening sumber bank lain dicek dulu, karena
 * penanda myBCA ("Transfer Successful") bisa muncul juga di app lain. blu lebih spesifik dari myBCA.
 */
export function detectApp(text: string): SourceApp {
  const labeledApp = detectLabeledApp(text)
  if (labeledApp) return labeledApp
  if (/No\.?\s*Ref\.?\s*blu|haloblu/i.test(text) || (/Transaksi Berhasil/i.test(text) && /Tipe Transaksi/i.test(text)))
    return 'blu'
  if (/(QRIS Payment|Payment|Transfer) Successful|Flazz Top Up Successful|^RRN$|Payment to/im.test(text)) return 'mybca'
  return 'unknown'
}

/** Fungsi murni: teks OCR → ParsedReceipt. Lookup data user dilakukan di luar (PRD bagian 8.3). */
export function parseReceipt(text: string): ParsedReceipt {
  const app = detectApp(text)
  switch (app) {
    case 'mybca':
      return parseMyBca(text)
    case 'blu':
      return parseBlu(text)
    default:
      return parseLabeled(text, app)
  }
}

export function getParseStatus(receipt: ParsedReceipt): ParseStatus {
  if (receipt.amount === null) return 'failed'
  return receipt.occurredAt && receipt.merchant ? 'ok' : 'partial'
}

