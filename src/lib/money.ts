const rupiahNumber = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })

/** 38400 → "Rp38.400" (tanpa spasi, sesuai copy notifikasi PRD bagian 7.1). */
export function formatRupiah(amount: number): string {
  return `Rp${rupiahNumber.format(amount)}`
}
