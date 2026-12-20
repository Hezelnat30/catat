import { createServerFn } from '@tanstack/react-start'
import { toMerchantKey } from '@/features/capture/parsers'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import { assertId } from '@/lib/validate'
import type { TransactionDetail } from '../types'
import { toTransactionType } from './to-transaction-type'

export const getTransaction = createServerFn({ method: 'GET' })
  .validator((id: string) => assertId(id, 'Transaksi'))
  .handler(async ({ data: id }): Promise<TransactionDetail> => {
    const supabase = getSupabaseServerClient()
    const { data: tx, error } = await supabase
      .from('transactions')
      .select(
        'id, type, direction, amount, merchant, note, category_id, wallet_id, from_wallet_id, to_wallet_id, occurred_at, source, source_app, ref, draft_id',
      )
      .eq('id', id)
      .maybeSingle()
    if (error) throw new Error(error.message)
    if (!tx) throw new Error('Transaksi nggak ketemu')

    const merchantKey = tx.merchant ? toMerchantKey(tx.merchant) : null
    const [draft, rule, categories, wallets, reconciliation] = await Promise.all([
      tx.draft_id
        ? supabase.from('drafts').select('received_at').eq('id', tx.draft_id).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      merchantKey
        ? supabase.from('merchant_rules').select('category_id, wallet_id, confirm_count').eq('merchant_key', merchantKey).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      supabase.from('categories').select('id, name'),
      supabase.from('wallets').select('id, name'),
      supabase
        .from('wallet_reconciliations')
        .select('wallet_id, app_balance, actual_balance')
        .eq('transaction_id', id)
        .maybeSingle(),
    ])
    for (const result of [draft, rule, categories, wallets, reconciliation]) {
      if (result.error) throw new Error(result.error.message)
    }
    const categoryName = (categoryId: string | null) => categories.data?.find((c) => c.id === categoryId)?.name ?? null
    const walletName = (walletId: string | null) => wallets.data?.find((w) => w.id === walletId)?.name ?? null

    return {
      id: tx.id,
      ...toTransactionType(tx.type, tx.direction),
      amount: tx.amount,
      merchant: tx.merchant,
      note: tx.note,
      categoryId: tx.category_id,
      walletId: tx.wallet_id,
      fromWalletId: tx.from_wallet_id,
      toWalletId: tx.to_wallet_id,
      occurredAt: tx.occurred_at,
      source: tx.source === 'shortcut' ? 'shortcut' : 'manual',
      sourceApp: tx.source_app,
      ref: tx.ref,
      capturedAt: draft.data?.received_at ?? null,
      merchantRule: rule.data
        ? {
            categoryName: categoryName(rule.data.category_id) ?? '?',
            walletName: walletName(rule.data.wallet_id) ?? '?',
            confirmCount: rule.data.confirm_count,
          }
        : null,
      reconciliation: reconciliation.data
        ? {
            walletId: reconciliation.data.wallet_id,
            appBalance: reconciliation.data.app_balance,
            actualBalance: reconciliation.data.actual_balance,
          }
        : null,
    }
  })
