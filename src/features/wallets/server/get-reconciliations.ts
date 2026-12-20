import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import { assertId } from '@/lib/validate'
import type { ReconciliationHistory, ReconciliationItem, ReconciliationOutcome } from '../types'

function toOutcome(resolution: string, undoneAt: string | null): ReconciliationOutcome {
  if (undoneAt) return 'undone'
  return resolution === 'matched' || resolution === 'expense' || resolution === 'income' ? resolution : 'adjustment'
}

/** Riwayat cocokkan satu rekening, terbaru dulu. Daftar kecil, tanpa pagination (PRD bagian 9.3). */
export const getReconciliations = createServerFn({ method: 'GET' })
  .validator((walletId: string) => assertId(walletId, 'Rekening'))
  .handler(async ({ data: walletId }): Promise<ReconciliationHistory> => {
    const supabase = getSupabaseServerClient()
    const [wallet, rows] = await Promise.all([
      supabase.from('wallets').select('name').eq('id', walletId).single(),
      supabase
        .from('wallet_reconciliations')
        .select('id, created_at, app_balance, actual_balance, diff, resolution, undone_at, transaction_id')
        .eq('wallet_id', walletId)
        .order('created_at', { ascending: false }),
    ])
    if (wallet.error) throw new Error(wallet.error.message)
    if (rows.error) throw new Error(rows.error.message)

    // Nama pos buat "Lupa dicatat · <pos>": diambil dari transaksi expense-nya.
    const expenseIds = rows.data.flatMap((r) => (r.resolution === 'expense' && r.transaction_id ? [r.transaction_id] : []))
    const categoryByTx = new Map<string, string>()
    if (expenseIds.length > 0) {
      const [txs, categories] = await Promise.all([
        supabase.from('transactions').select('id, category_id').in('id', expenseIds),
        supabase.from('categories').select('id, name'),
      ])
      if (txs.error) throw new Error(txs.error.message)
      if (categories.error) throw new Error(categories.error.message)
      const categoryName = new Map(categories.data.map((c) => [c.id, c.name]))
      for (const tx of txs.data) {
        const name = tx.category_id ? categoryName.get(tx.category_id) : undefined
        if (name) categoryByTx.set(tx.id, name)
      }
    }

    const items = rows.data.map(
      (r): ReconciliationItem => ({
        id: r.id,
        createdAt: r.created_at,
        appBalance: r.app_balance,
        actualBalance: r.actual_balance,
        diff: r.diff,
        outcome: toOutcome(r.resolution, r.undone_at),
        categoryName: r.transaction_id ? (categoryByTx.get(r.transaction_id) ?? null) : null,
        transactionId: r.transaction_id,
      }),
    )
    return {
      walletName: wallet.data.name,
      items,
      unrecordedTotal: items.reduce((sum, item) => (item.outcome === 'adjustment' ? sum + item.diff : sum), 0),
    }
  })
