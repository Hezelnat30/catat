import type { CategorySpend } from '@/lib/budget'
import type { ParsedReceipt } from '@/features/capture/types'

export type WalletKind = 'regular' | 'savings'

export type WalletBalance = { id: string; name: string; balance: number; kind: WalletKind }

export type DraftSummary = {
  id: string
  kind: 'expense' | 'transfer'
  merchant: string | null
  amount: number | null
  parseStatus: 'ok' | 'partial' | 'failed'
  occurredAt: string
  categoryName: string | null
  walletName: string | null
}

/** Semua yang dibutuhkan Beranda + data pilihan (pos, rekening) buat layar lain. */
export type MoneySummary = {
  today: string
  cycle: { id: string; startsOn: string; endsOn: string }
  /** Gajian nominal berikutnya (tanpa geser weekend/override), buat badge "Gajian maju". */
  nextNominalPayday: string | null
  spend: CategorySpend[]
  /** categoryId → rekening default pos (dipakai Tambah manual). */
  categoryWallet: Record<string, string>
  wallets: WalletBalance[]
  drafts: DraftSummary[]
  /** Total pengeluaran per tanggal Jakarta, tiap hari siklus (`startsOn` s.d. sehari sebelum `endsOn`). */
  dailySpend: { date: string; amount: number }[]
}

export type TransactionType = 'expense' | 'income' | 'transfer' | 'adjustment'

/** Arah `adjustment` (Cocokkan saldo): `in` = saldo ditambah, `out` = dikurangi. Selain adjustment = null. */
export type AdjustmentDirection = 'in' | 'out' | null

export type TransactionListItem = {
  id: string
  type: TransactionType
  direction: AdjustmentDirection
  amount: number
  title: string
  categoryName: string | null
  walletLabel: string
  occurredAt: string
}

export type TransactionDetail = {
  id: string
  type: TransactionType
  direction: AdjustmentDirection
  amount: number
  merchant: string | null
  note: string | null
  categoryId: string | null
  walletId: string | null
  fromWalletId: string | null
  toWalletId: string | null
  occurredAt: string
  source: 'shortcut' | 'manual'
  sourceApp: string | null
  ref: string | null
  capturedAt: string | null
  merchantRule: { categoryName: string; walletName: string; confirmCount: number } | null
  /** Riwayat Cocokkan saldo yang membuat transaksi ini ("Dari cocokkan"). */
  reconciliation: { walletId: string; appBalance: number; actualBalance: number } | null
}

export type ReviewData = {
  draft: {
    id: string
    rawText: string
    parseStatus: 'ok' | 'partial' | 'failed'
    parsed: ParsedReceipt | null
    suggestedCategoryId: string | null
    suggestedWalletId: string | null
    ref: string | null
    receivedAt: string
    status: 'pending' | 'saved' | 'discarded'
  }
  /** Urutan draft pending (buat "1 dari 2" dan draft berikutnya). */
  pendingIds: string[]
  suggestedToWalletId: string | null
}
