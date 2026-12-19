const rupiahNumber = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })

/** 38400 → "Rp38.400" (tanpa spasi, sesuai copy notifikasi PRD bagian 7.1). */
export function formatRupiah(amount: number): string {
  return `Rp${rupiahNumber.format(amount)}`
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
