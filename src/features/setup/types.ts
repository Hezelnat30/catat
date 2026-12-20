import type { WalletKind } from '@/features/transactions/types'
import type { CategoryKind } from '@/lib/budget'
import type { WeekendRule } from '@/lib/cycle'
import type { SETUP_STEPS } from './constants'

export type SetupStep = (typeof SETUP_STEPS)[number]

export type SetupWallet = {
  id: string
  name: string
  bankCode: string | null
  role: string | null
  last4: string | null
  openingBalance: number
  kind: WalletKind
}

export type SetupBudgetItem = {
  name: string
  kind: CategoryKind
  amount: number
  walletId: string | null
  isSystem: boolean
}

/** Semua yang dibutuhkan layar setup, dibaca sekali dengan sesi user (kena RLS). */
export type SetupState = {
  today: string
  wallets: SetupWallet[]
  payday: { day: number | null; rule: WeekendRule; salaryWalletId: string | null }
  /** Pos + budget siklus aktif kalau langkah anggaran pernah disimpan, kalau belum kosong. */
  budgets: SetupBudgetItem[]
  /** Nama bank yang struknya sudah dibaca parser, buat keterangan di langkah rekening. */
  receiptBanks: string[]
}
