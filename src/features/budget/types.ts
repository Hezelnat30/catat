import type { CategoryKind } from '@/lib/budget'
import type { WeekendRule } from '@/lib/cycle'

export type BudgetRow = {
  categoryId: string
  name: string
  kind: CategoryKind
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
  /** Semua siklus, terbaru dulu (buat sheet Pilih periode). */
  cycles: { id: string; startsOn: string; endsOn: string }[]
  /**
   * Hanya siklus berjalan: pos yang ikut rencana siklus depan (pos aktif + pos baru dari
   * Rencana), dengan anggaran siklus ini sebagai nilai awal.
   */
  /** Hanya siklus berjalan: periode siklus depan (akhir = perkiraan dari aturan gajian). */
  planPeriod: { startsOn: string; endsOn: string } | null
  planBase: { categoryId: string; name: string; kind: CategoryKind; current: number }[]
}

export type CategoryDetail = {
  categoryId: string
  name: string
  kind: CategoryKind
  budget: number
  spent: number
  remaining: number
  cycle: { id: string; startsOn: string; endsOn: string }
  /** Ada di rencana siklus depan: ubah anggaran siklus ini nggak menimpa rencana. */
  planned: boolean
  transactions: { id: string; title: string; walletName: string; amount: number; occurredAt: string }[]
}

/** Pengaturan → Gajian. */
export type PaydaySettingsData = {
  today: string
  day: number
  rule: WeekendRule
  salaryWalletId: string
  /** Rekening biasa (bukan tabungan) buat pilihan "Gaji masuk ke". */
  wallets: { id: string; name: string }[]
  cycle: { startsOn: string; endsOn: string }
  /** Gajian yang digeser manual di Anggaran dan belum lewat. Tetap dipakai walau aturan berubah. */
  overrideDate: string | null
}
