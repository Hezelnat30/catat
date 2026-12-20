import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import { assertId, assertIso, cleanText } from '@/lib/validate'
import type { ReconcileResolution, ReconcileResult } from '../types'

/** Pesan error RPC kalau saldo app berubah sejak sheet dibuka (PRD bagian 3.9). Client menangkap & refetch. */
export const BALANCE_CHANGED = 'balance_changed'

export type ReconcileInput = {
  walletId: string
  actualBalance: number
  /** Saldo app yang dilihat user waktu mengetik saldo asli. */
  expectedAppBalance: number
  resolution: ReconcileResolution
  /** Wajib buat `expense`. */
  categoryId: string | null
  /** Buat `expense`/`income`; null = sekarang. */
  occurredAt: string | null
  note: string
}

function assertBalance(value: unknown, label: string): number {
  if (!Number.isSafeInteger(value) || (value as number) < 0) throw new Error(`${label} nggak valid`)
  return value as number
}

/**
 * RPC `reconcile_wallet`: riwayat cocokkan + transaksi selisihnya (expense/income/adjustment)
 * dalam satu transaksi Postgres. Selisih 0 = riwayat `matched` tanpa transaksi.
 */
export const reconcileWallet = createServerFn({ method: 'POST' })
  .validator((input: ReconcileInput): ReconcileInput => {
    const resolution: ReconcileResolution =
      input.resolution === 'expense' || input.resolution === 'income' ? input.resolution : 'adjustment'
    return {
      walletId: assertId(input.walletId, 'Rekening'),
      actualBalance: assertBalance(input.actualBalance, 'Saldo asli'),
      expectedAppBalance: Number.isSafeInteger(input.expectedAppBalance) ? input.expectedAppBalance : 0,
      resolution,
      categoryId: resolution === 'expense' ? assertId(input.categoryId, 'Pos') : null,
      occurredAt: input.occurredAt ? assertIso(input.occurredAt) : null,
      note: cleanText(input.note),
    }
  })
  .handler(async ({ data }): Promise<ReconcileResult> => {
    const { data: rows, error } = await getSupabaseServerClient().rpc('reconcile_wallet', {
      p_wallet_id: data.walletId,
      p_actual_balance: data.actualBalance,
      p_expected_app_balance: data.expectedAppBalance,
      p_resolution: data.resolution,
      // Types hasil generate menganggap parameter wajib, padahal SQL menerima null.
      p_category_id: data.categoryId as string,
      p_occurred_at: data.occurredAt as string,
      p_note: data.note,
    })
    if (error) throw new Error(error.message)
    const row = rows?.[0]
    if (!row) throw new Error('Cocokkan gagal disimpan')
    return { reconciliationId: row.reconciliation_id, transactionId: row.transaction_id ?? null, diff: row.diff }
  })

/** RPC `undo_reconciliation`: hapus transaksi selisihnya + tandai riwayat "Diurungkan". */
export const undoReconciliation = createServerFn({ method: 'POST' })
  .validator((id: string) => assertId(id, 'Riwayat cocokkan'))
  .handler(async ({ data }) => {
    const { error } = await getSupabaseServerClient().rpc('undo_reconciliation', { p_reconciliation_id: data })
    if (error) throw new Error(error.message)
  })
