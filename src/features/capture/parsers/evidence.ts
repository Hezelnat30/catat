import type { ParsedReceipt } from '../types'

/**
 * Nominal yang ditempeli mata uang: `Rp50.000`, `Rp 1.500.000,00`, `IDR 36,000.00`, `Rp 500`.
 * OCR sering membaca "Rp" jadi "RD" (PRD bagian 8.3). Angka ribuan tanpa mata uang
 * ("12.345 likes", "1.000.000+ download") sengaja nggak dihitung.
 */
const CURRENCY_AMOUNT = /\b(?:IDR|R[pPD])\.?\s*(?:\d{1,3}(?:[.,]\d{3})+|\d{3,})(?:[.,]\d{2})?(?!\d)/

/** Status sukses di layar bukti transaksi bank / e-wallet. */
const SUCCESS = /\b(?:berhasil|sukses|successful|success)\b/i

/** Nomor referensi / ID transaksi: hampir selalu ada di bukti transaksi, jarang di layar lain. */
const REFERENCE =
  /\b(?:no\.?\s*ref(?:erensi)?|nomor\s+referensi|ref(?:erence)?\.?\s*(?:no|number)|reference|rrn|id\s+transaksi|no\.?\s*transaksi|nomor\s+transaksi|kode\s+transaksi|transaction\s+id)\b/i

/** Kata transaksi yang lebih lemah: perlu ditemani tanggal. */
const TRANSACTION_WORD =
  /\b(?:pembayaran|bayar|dibayar|payment|paid|transfer|top\s?up|isi\s+saldo|total|subtotal|tagihan|struk|receipt|invoice)\b/i

const DATE =
  /\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\s+(?:jan(?:uari)?|feb(?:ruari)?|mar(?:et)?|apr(?:il)?|mei|may|jun(?:i)?|jul(?:i)?|agu(?:stus)?|aug|sep(?:tember)?|okt(?:ober)?|oct|nov(?:ember)?|des(?:ember)?|dec)\s+\d{4}\b/i

/**
 * Sinyal layar app yang bukan struk (Play Store, Instagram, feed). Tiap grup dihitung sekali,
 * jadi satu tombol "Bagikan" di bukti transfer nggak langsung bikin ditolak.
 */
const NON_RECEIPT_SIGNALS = [
  /\b(?:instal|install|pasang|download|unduh(?:an)?|perbarui|diperbarui)\b/i,
  /\b(?:ulasan|reviews?|rating|terjual)\b/i,
  /\b(?:followers?|pengikut|following|mengikuti|ikuti|follow)\b/i,
  /\b(?:likes?|suka|disukai|komentar|comments?|bagikan|share)\b/i,
  /\b(?:reels?|stories|for\s+you|sponsored|bersponsor|jelajahi|explore)\b/i,
  /\b(?:keranjang|beli\s+sekarang|checkout)\b/i,
]

/**
 * Penyaring screenshot non-struk (PRD bagian 3.5).
 * - myBCA & blu selalu lolos: penandanya sudah spesifik. Bank lain cuma dikenali dari logo/rekening
 *   sumber, yang juga muncul di layar beranda app-nya, jadi tetap disaring.
 * - Wajib ada nominal bermata uang. Home Screen & Play Store gratis berhenti di sini.
 * - Penanda kuat (berhasil / no. referensi) → lolos, kecuali layarnya penuh sinyal feed (iklan "Berhasil hemat Rp…").
 * - Penanda lemah (total / pembayaran / transfer) → butuh tanggal dan nyaris tanpa sinyal app lain.
 */
export function hasReceiptEvidence(text: string, receipt: ParsedReceipt): boolean {
  if (receipt.sourceApp === 'mybca' || receipt.sourceApp === 'blu') return true
  if (!CURRENCY_AMOUNT.test(text)) return false

  const uiSignals = NON_RECEIPT_SIGNALS.filter((pattern) => pattern.test(text)).length
  if (SUCCESS.test(text) || REFERENCE.test(text)) return uiSignals < 3

  return TRANSACTION_WORD.test(text) && DATE.test(text) && uiSignals < 2
}
