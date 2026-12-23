import type { ParseStatus, ParsedReceipt, SourceApp } from '../types'
import { parseBlu } from './parse-blu'
import { parseMyBca } from './parse-mybca'

export { hasReceiptEvidence } from './evidence'
export { toMerchantKey } from './merchant'
export { parseWithAI } from './parse-with-ai'

/** Deteksi app dari penanda teks (PRD bagian 8.1). blu dicek dulu karena penandanya lebih spesifik. */
export function detectApp(text: string): SourceApp {
  if (/No\.?\s*Ref\.?\s*blu|haloblu/i.test(text) || (/Transaksi Berhasil/i.test(text) && /Tipe Transaksi/i.test(text)))
    return 'blu'
  if (/(QRIS Payment|Payment|Transfer) Successful|Flazz Top Up Successful|^RRN$|Payment to/im.test(text)) return 'mybca'
  return 'unknown'
}

const UNKNOWN_RECEIPT: ParsedReceipt = {
  sourceApp: 'unknown',
  kind: 'unknown',
  amount: null,
  merchant: null,
  occurredAt: null,
  ref: null,
  appCategory: null,
  confidence: 'low',
}

/** Fungsi murni: teks OCR → ParsedReceipt. Lookup data user dilakukan di luar (PRD bagian 8.3). */
export function parseReceipt(text: string): ParsedReceipt {
  switch (detectApp(text)) {
    case 'mybca':
      return parseMyBca(text)
    case 'blu':
      return parseBlu(text)
    case 'unknown':
      return UNKNOWN_RECEIPT
  }
}

export function getParseStatus(receipt: ParsedReceipt): ParseStatus {
  if (receipt.amount === null) return 'failed'
  return receipt.occurredAt && receipt.merchant ? 'ok' : 'partial'
}

