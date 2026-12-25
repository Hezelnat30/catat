const rupiahNumber = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })

/** 38400 → "Rp38.400" (tanpa spasi, sesuai copy notifikasi PRD bagian 7.1). */
export function formatRupiah(amount: number): string {
  return `Rp${rupiahNumber.format(amount)}`
}

/** "Rp4.200.000" → "Rp*******" (satu bintang per digit, titik dibuang). */
export function maskRupiah(formatted: string): string {
  return formatted.replace(/\./g, '').replace(/\d/g, '*')
}

/** "4.200.000" / "Rp 4.200.000" → 4200000. Kosong → 0. Selain digit diabaikan. */
export function parseRupiahInput(value: string): number {
  const digits = value.replace(/\D/g, '')
  return digits ? Number(digits) : 0
}

/** 4200000 → "4.200.000" untuk isi input (tanpa "Rp"). 0 → "". */
export function formatRupiahInput(amount: number): string {
  return amount ? rupiahNumber.format(amount) : ''
}

const compactNumber = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 })

/** Ringkas buat daftar pos: 260000 → "Rp260rb", 19600 → "Rp19,6rb", 1250000 → "Rp1,3jt". */
export function formatRupiahCompact(amount: number): string {
  const sign = amount < 0 ? '−' : ''
  const abs = Math.abs(amount)
  if (abs >= 1_000_000) return `${sign}Rp${compactNumber.format(abs / 1_000_000)}jt`
  if (abs >= 1_000) return `${sign}Rp${compactNumber.format(abs / 1_000)}rb`
  return `${sign}Rp${abs}`
}

/**
 * Nominal bertanda buat daftar transaksi: pengeluaran "−Rp38.400", pemasukan "+Rp5.000.000".
 * Penyesuaian saldo ikut arahnya (`out` = minus).
 */
export function formatSignedRupiah(
  amount: number,
  type: 'expense' | 'income' | 'transfer' | 'adjustment',
  direction: 'in' | 'out' | null = null,
): string {
  if (type === 'expense' || (type === 'adjustment' && direction === 'out')) return `−${formatRupiah(amount)}`
  if (type === 'income' || (type === 'adjustment' && direction === 'in')) return `+${formatRupiah(amount)}`
  return formatRupiah(amount)
}

/** Selisih bertanda: −45000 → "−Rp45.000", 50000 → "+Rp50.000", 0 → "Rp0". */
export function formatRupiahDiff(diff: number): string {
  if (diff < 0) return `−${formatRupiah(-diff)}`
  if (diff > 0) return `+${formatRupiah(diff)}`
  return formatRupiah(0)
}
