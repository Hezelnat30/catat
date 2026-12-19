export type BudgetRow = {
  categoryId: string
  name: string
  kind: 'fixed' | 'flexible'
  dueDay: number | null
  budget: number
  spent: number
  remaining: number
}

export type BudgetCycle = {
  id: string
  startsOn: string
  endsOn: string
  salaryAmount: number | null
  salaryConfirmedAt: string | null
}

export type BudgetData = {
  today: string
  cycle: BudgetCycle
  isCurrent: boolean
  prevCycleId: string | null
  nextCycleId: string | null
  rows: BudgetRow[]
  /** Gaji terakhir yang dikonfirmasi (siklus ini atau sebelumnya), buat prefill & "Belum dialokasikan". */
  lastSalary: number | null
  salaryWalletId: string | null
  wallets: { id: string; name: string }[]
  /** Hanya siklus berjalan: gajian berikutnya (= akhir siklus) + tanggal nominalnya. */
  nextPayday: { date: string; nominal: string; isOverride: boolean } | null
  /** Rencana siklus depan yang sudah disimpan (categoryId → nominal). Kosong = belum diatur. */
  plan: Record<string, number>
}

export type CategoryDetail = {
  categoryId: string
  name: string
  kind: 'fixed' | 'flexible'
  budget: number
  spent: number
  remaining: number
  cycle: { id: string; startsOn: string; endsOn: string }
  transactions: { id: string; title: string; walletName: string; amount: number; occurredAt: string }[]
}
