/** Rumus angka Beranda (PRD bagian 3.8). Murni, tanpa I/O. */

/** fixed = Pengeluaran utama, flexible = Pengeluaran sekunder, saving = Tabungan. */
export type CategoryKind = 'fixed' | 'flexible' | 'saving'

/** Pos tabungan terisi dari transfer, bukan pengeluaran: nggak ikut angka pengeluaran Beranda. */
export function isSpendingCategory(c: { kind: CategoryKind }): boolean {
  return c.kind !== 'saving'
}

export type CategorySpend = {
  categoryId: string
  name: string
  kind: CategoryKind
  budget: number
  spent: number
  remaining: number
}

/** Σ budget fleksibel − Σ pengeluaran fleksibel siklus ini. */
export function getFlexibleRemaining(spend: CategorySpend[]): number {
  return spend.filter((c) => c.kind === 'flexible').reduce((sum, c) => sum + c.remaining, 0)
}

/**
 * Aman dipakai hari ini = sisa fleksibel / hari sampai gajian, dibulatkan ke bawah per 500.
 * 595.000 / 7 → 85.000. 556.600 / 7 = 79.514 → 79.500. Hasil ≤ 0 → 0.
 */
export function getSafeToSpendToday(flexibleRemaining: number, daysUntilPayday: number): number {
  const days = Math.max(1, daysUntilPayday)
  return Math.max(0, Math.floor(flexibleRemaining / days / 500) * 500)
}

/** Pos bahaya kalau sisa < 10% anggaran atau minus. */
export function isCategoryInDanger({ budget, remaining }: Pick<CategorySpend, 'budget' | 'remaining'>): boolean {
  return remaining < 0 || (budget > 0 && remaining < budget * 0.1)
}

export type BudgetTotals = { budget: number; spent: number; remaining: number }

/** Total semua pos (tetap + fleksibel): gaji habis dibagi ke pos, jadi ini "anggaran bulan ini". */
export function getBudgetTotals(spend: CategorySpend[]): BudgetTotals {
  const budget = spend.reduce((sum, c) => sum + c.budget, 0)
  const spentTotal = spend.reduce((sum, c) => sum + c.spent, 0)
  return { budget, spent: spentTotal, remaining: budget - spentTotal }
}

export type BudgetStatus = 'safe' | 'tight' | 'over'

/** Mepet = sisa total < 20% anggaran. Lewat = sisa total minus. */
export function getBudgetStatus({ budget, remaining }: BudgetTotals): BudgetStatus {
  // Merah: sisa 0% sampai minus. Kuning: terpakai ≥ 75% (sisa ≤ 25%).
  if (budget > 0 ? remaining <= 0 : remaining < 0) return 'over'
  if (budget > 0 && remaining <= budget * 0.25) return 'tight'
  return 'safe'
}
