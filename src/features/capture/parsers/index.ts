import type { ParseStatus, ParsedReceipt, SourceApp } from '../types'
import { parseBlu } from './parse-blu'
import { parseMyBca } from './parse-mybca'
import { toLines } from './text'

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

/**
 * App yang dikenal sudah punya penanda transaksi khusus. Untuk OCR lain, simpan draft hanya
 * kalau ada nominal dan minimal dua sinyal pendukung: tanggal, total, atau kandidat merchant.
 */
export function hasReceiptEvidence(text: string, receipt: ParsedReceipt): boolean {
  if (receipt.sourceApp !== 'unknown') return true

  const lines = toLines(text)
  const hasAmount = /\b(?:Rp|IDR)\.?\s*\d[\d.,]*|\b\d{1,3}(?:[.,]\d{3})+(?:,\d{2})?\b/i.test(text)
  const hasDate =
    /\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/.test(text) ||
    /\b\d{1,2}\s+(?:jan(?:uari)?|feb(?:ruari)?|mar(?:et)?|apr(?:il)?|mei|jun(?:i)?|jul(?:i)?|agu(?:stus)?|sep(?:tember)?|okt(?:ober)?|nov(?:ember)?|des(?:ember)?|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\s+\d{4}\b/i.test(text)
  const hasTotal = /\b(?:grand\s+total|total|subtotal|jumlah|tagihan|bayar|pembayaran|amount\s+due|amount\s+paid)\b/i.test(text)
  const hasMerchant =
    /\b(?:merchant|toko|store|seller|penjual)\b/i.test(text) ||
    lines.slice(0, 5).some((line) => {
      const words = line.match(/[A-Za-zÀ-ÿ]{2,}/g) ?? []
      return (
        line.length <= 48 &&
        words.length >= 2 &&
        !/\b(?:total|subtotal|payment|pembayaran|tanggal|date|receipt|struk|home|search|settings|pengaturan|saldo|balance)\b/i.test(line)
      )
    })

  return hasAmount && [hasDate, hasTotal, hasMerchant].filter(Boolean).length >= 2
}
