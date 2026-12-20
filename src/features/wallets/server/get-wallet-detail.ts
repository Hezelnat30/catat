import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import { assertId } from '@/lib/validate'
import type { WalletDetail } from '../types'

type Input = { walletId: string; cycleId: string }

/** Saldo rekening + total masuk/keluar di siklus berjalan (tanggal Jakarta). */
export const getWalletDetail = createServerFn({ method: 'GET' })
  .validator((input: Input): Input => ({ walletId: assertId(input.walletId, 'Rekening'), cycleId: assertId(input.cycleId, 'Siklus') }))
  .handler(async ({ data: { walletId, cycleId } }): Promise<WalletDetail> => {
    const supabase = getSupabaseServerClient()
    const [wallet, cycle, drafts, walletRow, lastRec] = await Promise.all([
      supabase.from('wallet_balances').select('wallet_id, name, balance, kind').eq('wallet_id', walletId).single(),
      supabase.from('cycles').select('starts_on, ends_on').eq('id', cycleId).single(),
      supabase
        .from('drafts')
        .select('id')
        .eq('status', 'pending')
        .eq('suggested_wallet_id', walletId)
        .order('received_at'),
      supabase.from('wallets').select('created_at').eq('id', walletId).single(),
      supabase
        .from('wallet_reconciliations')
        .select('created_at, diff')
        .eq('wallet_id', walletId)
        .is('undone_at', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ])
    if (wallet.error) throw new Error(wallet.error.message)
    if (cycle.error) throw new Error(cycle.error.message)
    if (drafts.error) throw new Error(drafts.error.message)
    if (walletRow.error) throw new Error(walletRow.error.message)
    if (lastRec.error) throw new Error(lastRec.error.message)

    const sinceAt = lastRec.data?.created_at ?? walletRow.data.created_at
    const { count: sinceCount, error: countError } = await supabase
      .from('transactions')
      .select('id', { count: 'exact', head: true })
      .or(`wallet_id.eq.${walletId},from_wallet_id.eq.${walletId},to_wallet_id.eq.${walletId}`)
      .gte('occurred_at', sinceAt)
    if (countError) throw new Error(countError.message)

    const { data: rows, error } = await supabase
      .from('transactions')
      .select('type, amount, wallet_id, from_wallet_id, to_wallet_id')
      .or(`wallet_id.eq.${walletId},from_wallet_id.eq.${walletId},to_wallet_id.eq.${walletId}`)
      .gte('occurred_at', `${cycle.data.starts_on}T00:00:00+07:00`)
      .lt('occurred_at', `${cycle.data.ends_on}T00:00:00+07:00`)
    if (error) throw new Error(error.message)

    let moneyIn = 0
    let moneyOut = 0
    for (const t of rows ?? []) {
      if ((t.type === 'income' && t.wallet_id === walletId) || (t.type === 'transfer' && t.to_wallet_id === walletId)) moneyIn += t.amount
      if ((t.type === 'expense' && t.wallet_id === walletId) || (t.type === 'transfer' && t.from_wallet_id === walletId)) moneyOut += t.amount
    }
    return {
      id: walletId,
      name: wallet.data.name ?? 'Rekening',
      kind: wallet.data.kind === 'savings' ? 'savings' : 'regular',
      balance: wallet.data.balance ?? 0,
      moneyIn,
      moneyOut,
      cycle: { startsOn: cycle.data.starts_on, endsOn: cycle.data.ends_on },
      pendingDrafts: { count: drafts.data.length, firstId: drafts.data[0]?.id ?? null },
      lastReconciliation: lastRec.data ? { createdAt: lastRec.data.created_at, diff: lastRec.data.diff } : null,
      since: { at: sinceAt, reconciled: !!lastRec.data, transactionCount: sinceCount ?? 0 },
    }
  })
