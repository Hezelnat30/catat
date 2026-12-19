import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import type { TransactionListItem } from '../types'

/** Batas MVP: 300 transaksi terbaru sudah lebih dari cukup buat beberapa siklus. */
const LIST_LIMIT = 300

/** Daftar transaksi terbaru, opsional difilter satu rekening (asal/tujuan transfer ikut). */
export type TransactionFilter = { walletId: string | null; type: 'expense' | 'income' | null }

export const getTransactions = createServerFn({ method: 'GET' })
  .validator(
    (input: TransactionFilter): TransactionFilter => ({
      walletId: typeof input?.walletId === 'string' && input.walletId ? input.walletId : null,
      type: input?.type === 'expense' || input?.type === 'income' ? input.type : null,
    }),
  )
  .handler(async ({ data: { walletId, type } }): Promise<TransactionListItem[]> => {
    const supabase = getSupabaseServerClient()
    let query = supabase
      .from('transactions')
      .select('id, type, amount, merchant, note, occurred_at, wallet_id, from_wallet_id, to_wallet_id, category_id')
      .order('occurred_at', { ascending: false })
      .limit(LIST_LIMIT)
    if (type) query = query.eq('type', type)
    if (walletId) {
      query = query.or(`wallet_id.eq.${walletId},from_wallet_id.eq.${walletId},to_wallet_id.eq.${walletId}`)
    }
    const [transactions, categories, wallets] = await Promise.all([
      query,
      supabase.from('categories').select('id, name'),
      supabase.from('wallets').select('id, name'),
    ])
    for (const result of [transactions, categories, wallets]) {
      if (result.error) throw new Error(result.error.message)
    }

    const categoryName = new Map(categories.data?.map((c) => [c.id, c.name]))
    const walletName = new Map(wallets.data?.map((w) => [w.id, w.name]))

    return (transactions.data ?? []).map((t) => {
      const type = t.type === 'income' || t.type === 'transfer' ? t.type : 'expense'
      const category = t.category_id ? (categoryName.get(t.category_id) ?? null) : null
      const walletLabel =
        type === 'transfer'
          ? `${walletName.get(t.from_wallet_id ?? '') ?? '?'} → ${walletName.get(t.to_wallet_id ?? '') ?? '?'}`
          : (walletName.get(t.wallet_id ?? '') ?? '?')
      const fallbackTitle = type === 'transfer' ? 'Transfer' : type === 'income' ? 'Pemasukan' : (category ?? 'Pengeluaran')
      return {
        id: t.id,
        type,
        amount: t.amount,
        title: t.merchant ?? t.note ?? fallbackTitle,
        categoryName: type === 'transfer' ? 'Transfer' : type === 'income' ? 'Pemasukan' : category,
        walletLabel,
        occurredAt: t.occurred_at,
      }
    })
  })
