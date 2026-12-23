import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import { assertId, cleanText } from '@/lib/validate'
import type { AccountItem } from '../types'

// Semua lewat sesi user (RLS). user_id diambil database dari auth.uid(), nggak pernah dari body.

/** Rekening aktif + saldo + apakah saldo awal masih boleh diubah (belum ada aktivitas). */
export const getAccounts = createServerFn({ method: 'GET' }).handler(async (): Promise<AccountItem[]> => {
  const supabase = getSupabaseServerClient()
  const [wallets, balances, reconciled] = await Promise.all([
    supabase.from('wallets').select('id, name, kind, bank_code, opening_balance').is('archived_at', null).order('sort'),
    supabase.from('wallet_balances').select('wallet_id, balance').is('archived_at', null),
    supabase.from('wallet_reconciliations').select('wallet_id'),
  ])
  if (wallets.error) throw new Error(wallets.error.message)
  if (balances.error) throw new Error(balances.error.message)
  if (reconciled.error) throw new Error(reconciled.error.message)

  // Satu query kecil per rekening (maks 20): cukup tahu ada transaksi atau nggak.
  const activity = await Promise.all(
    wallets.data.map(async (wallet) => {
      const { count, error } = await supabase
        .from('transactions')
        .select('id', { count: 'exact', head: true })
        .or(`wallet_id.eq.${wallet.id},from_wallet_id.eq.${wallet.id},to_wallet_id.eq.${wallet.id}`)
      if (error) throw new Error(error.message)
      return (count ?? 0) > 0
    }),
  )

  const balanceById = new Map(balances.data.map((b) => [b.wallet_id, b.balance ?? 0]))
  const reconciledIds = new Set(reconciled.data.map((r) => r.wallet_id))

  return wallets.data.map((wallet, index) => ({
    id: wallet.id,
    name: wallet.name,
    kind: wallet.kind === 'savings' ? 'savings' : 'regular',
    bankCode: wallet.bank_code,
    balance: balanceById.get(wallet.id) ?? wallet.opening_balance,
    openingBalance: wallet.opening_balance,
    hasActivity: activity[index] || reconciledIds.has(wallet.id),
  }))
})

function assertBalance(value: unknown): number {
  if (!Number.isSafeInteger(value) || (value as number) < 0) throw new Error('Saldo nggak valid')
  return value as number
}

export type AddWalletInput =
  | { kind: 'regular'; bankCode: string; openingBalance: number }
  | { kind: 'savings'; name: string; openingBalance: number }

/** RPC `add_wallet`: rekening bank (nama dari master data) atau tabungan. Return id rekening baru. */
export const addWallet = createServerFn({ method: 'POST' })
  .validator((input: AddWalletInput): AddWalletInput => {
    const openingBalance = assertBalance(input?.openingBalance)
    if (input.kind === 'savings') {
      const name = cleanText(input.name, 40)
      if (!name) throw new Error('Nama tabungan kosong')
      return { kind: 'savings', name, openingBalance }
    }
    // Kode dicek lagi di RPC terhadap tabel banks.
    if (typeof input.bankCode !== 'string' || !/^[a-z0-9-]{1,40}$/.test(input.bankCode)) throw new Error('Bank nggak valid')
    return { kind: 'regular', bankCode: input.bankCode, openingBalance }
  })
  .handler(async ({ data }): Promise<string> => {
    const { data: id, error } = await getSupabaseServerClient().rpc('add_wallet', {
      // Types hasil generate menganggap parameter wajib string, padahal SQL menerima null.
      p_bank_code: (data.kind === 'regular' ? data.bankCode : null) as string,
      p_name: (data.kind === 'savings' ? data.name : null) as string,
      p_opening_balance: data.openingBalance,
    })
    if (error) throw new Error(error.message)
    return id
  })

/** RPC `rename_wallet`: cuma rekening tabungan. */
export const renameWallet = createServerFn({ method: 'POST' })
  .validator((input: { walletId: string; name: string }) => {
    const name = cleanText(input?.name, 40)
    if (!name) throw new Error('Nama tabungan kosong')
    return { walletId: assertId(input.walletId, 'Rekening'), name }
  })
  .handler(async ({ data }) => {
    const { error } = await getSupabaseServerClient().rpc('rename_wallet', { p_wallet_id: data.walletId, p_name: data.name })
    if (error) throw new Error(error.message)
  })

/** RPC `set_opening_balance`: ditolak database kalau rekening sudah punya aktivitas. */
export const setOpeningBalance = createServerFn({ method: 'POST' })
  .validator((input: { walletId: string; amount: number }) => ({
    walletId: assertId(input?.walletId, 'Rekening'),
    amount: assertBalance(input.amount),
  }))
  .handler(async ({ data }) => {
    const { error } = await getSupabaseServerClient().rpc('set_opening_balance', {
      p_wallet_id: data.walletId,
      p_amount: data.amount,
    })
    if (error) {
      throw new Error(
        error.message === 'wallet_has_activity' ? 'Rekening ini udah punya transaksi. Pakai Cocokkan saldo.' : error.message,
      )
    }
  })
