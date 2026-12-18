import type { ParsedReceipt } from '../types'

/**
 * Fallback AI untuk struk yang gagal di-parse (PRD bagian 8.5). Bukan MVP: selalu `null`,
 * nggak memanggil API apa pun. Kalau nanti dinyalakan, hasilnya tetap divalidasi
 * (nominal harus muncul di teks mentah) dan tetap lewat Review.
 */
export async function parseWithAI(_text: string): Promise<ParsedReceipt | null> {
  return null
}
