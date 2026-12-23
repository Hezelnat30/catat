import type { WalletKind } from '@/features/transactions/types'

export type WalletDetail = {
  id: string
  name: string
  kind: WalletKind
  balance: number
  moneyIn: number
  moneyOut: number
  cycle: { startsOn: string; endsOn: string }
  /** Draft pending yang disarankan masuk rekening ini (peringatan di sheet cocokkan). */
  pendingDrafts: { count: number; firstId: string | null }
  /** Cocokkan terakhir yang belum diurungkan (baris "Terakhir dicocokkan"). */
  lastReconciliation: { createdAt: string; diff: number } | null
  /** Patokan "sejak dicocokkan": cocokkan terakhir, atau waktu rekening dibuat kalau belum pernah. */
  since: { at: string; reconciled: boolean; transactionCount: number }
}

/** Pilihan asal selisih yang bikin transaksi. `matched` diputuskan RPC sendiri kalau selisih 0. */
export type ReconcileResolution = 'expense' | 'income' | 'adjustment'

export type ReconcileResult = { reconciliationId: string; transactionId: string | null; diff: number }

export type ReconciliationOutcome = 'matched' | 'expense' | 'income' | 'adjustment' | 'undone'

export type ReconciliationItem = {
  id: string
  createdAt: string
  appBalance: number
  actualBalance: number
  diff: number
  outcome: ReconciliationOutcome
  /** Pos pengeluaran buat "Lupa dicatat · <pos>". */
  categoryName: string | null
  transactionId: string | null
}

export type ReconciliationHistory = {
  walletName: string
  items: ReconciliationItem[]
  /** Σ selisih `adjustment` yang belum diurungkan. */
  unrecordedTotal: number
}

/** Baris di Pengaturan → Rekening. */
export type AccountItem = {
  id: string
  name: string
  kind: WalletKind
  bankCode: string | null
  balance: number
  openingBalance: number
  /** Sudah punya transaksi/riwayat cocokkan: saldo awal dikunci, jalannya lewat Cocokkan saldo. */
  hasActivity: boolean
}
