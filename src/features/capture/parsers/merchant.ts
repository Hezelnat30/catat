// Singkatan badan usaha tetap huruf besar saat Title Case.
const UPPERCASE_WORDS = new Set(['PT', 'CV', 'TBK', 'UD', 'PLN', 'BCA', 'BRI', 'BNI', 'SPBU', 'QRIS'])

/** `HAPPYNEST LAUNDRY` → `Happynest Laundry`, `PT DOMPET ANAK BANGSA` → `PT Dompet Anak Bangsa`. */
export function toTitleCase(value: string): string {
  return value
    .toLowerCase()
    .split(/\s+/)
    .map((word) =>
      UPPERCASE_WORDS.has(word.toUpperCase()) ? word.toUpperCase() : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(' ')
}

// Baris lokasi di bawah nama merchant ("JAKARTA PUSAT", "Kota Jakarta Se"), kadang nempel di baris merchant.
export const LOCATION = /\b(KOTA|KAB(UPATEN)?\.?|JAKARTA|BANDUNG|BOGOR|DEPOK|TANGERANG|BEKASI|SURABAYA)\b.*$/i

/** Seluruh baris isinya lokasi, bukan nama merchant yang mengandung nama kota. */
export function isLocationLine(line: string): boolean {
  return line.search(LOCATION) === 0
}

/** Kunci ingatan merchant (PRD bagian 3.7): uppercase, spasi tunggal, angka cabang di akhir dibuang. */
export function toMerchantKey(merchant: string): string {
  return merchant
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\s\-#]*\d+$/, '')
    .trim()
}

/** Bersihkan nama merchant mentah dari OCR: buang tanda baca di ujung. */
export function cleanMerchant(value: string | null): string | null {
  const cleaned = value?.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').trim()
  return cleaned ? toTitleCase(cleaned) : null
}
