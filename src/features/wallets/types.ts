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
}

/** Pilihan asal selisih yang bikin transaksi. `matched` diputuskan RPC sendiri kalau selisih 0. */
export type ReconcileResolution = 'expense' | 'income' | 'adjustment'

export type ReconcileResult = { reconciliationId: string; transactionId: string | null; diff: number }
