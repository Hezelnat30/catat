import { getSupabaseServerClient } from '@/integrations/supabase/server'
import { assertAmount, assertId, assertIso, cleanText } from '@/lib/validate'
import { createServerFn } from '@tanstack/react-start'

export type ManualTransactionInput = {
  type: 'expense' | 'income'
  amount: number
  categoryId: string | null
  walletId: string
  occurredAt: string
  note: string
}

/** Tambah manual pengeluaran/pemasukan: satu baris, langsung lewat sesi user (PRD bagian 6.2). */
export const createManualTransaction = createServerFn({ method: 'POST' })
  .validator((input: ManualTransactionInput): ManualTransactionInput => {
    const type = input.type === 'income' ? 'income' : 'expense'
    return {
      type,
      amount: assertAmount(input.amount),
      categoryId: type === 'expense' ? assertId(input.categoryId, 'Pos') : null,
      walletId: assertId(input.walletId, 'Rekening'),
      occurredAt: assertIso(input.occurredAt),
      note: cleanText(input.note),
    }
  })
  .handler(async ({ data }) => {
    const supabase = getSupabaseServerClient()
    const { data: user } = await supabase.auth.getUser()
    if (!user.user) throw new Error('Belum login')
    const { error } = await supabase.from('transactions').insert({
      user_id: user.user.id,
      type: data.type,
      amount: data.amount,
      category_id: data.categoryId,
      wallet_id: data.walletId,
      occurred_at: data.occurredAt,
      note: data.note || null,
      source: 'manual',
    })
    if (error) throw new Error(error.message)
  })

export type ManualTransferInput = {
  fromWalletId: string
  toWalletId: string
  amount: number
  occurredAt: string
  note: string
  /** Pos tabungan yang diisi (cuma kalau tujuan rekening tabungan). */
  categoryId: string | null
  /** Biaya admin opsional: dicatat sebagai pengeluaran terpisah di pos `feeCategoryId`. */
  fee: number
  feeCategoryId: string | null
}

/**
 * Pindah uang antar rekening sendiri (RPC `create_transfer`): transfer satu baris, plus
 * pengeluaran biaya admin kalau ada. Satu transaksi Postgres.
 */
export const createManualTransfer = createServerFn({ method: 'POST' })
  .validator((input: ManualTransferInput): ManualTransferInput => {
    const fromWalletId = assertId(input.fromWalletId, 'Rekening asal')
    const toWalletId = assertId(input.toWalletId, 'Rekening tujuan')
    if (fromWalletId === toWalletId) throw new Error('Rekening asal dan tujuan sama')
    return {
      fromWalletId,
      toWalletId,
      amount: assertAmount(input.amount),
      occurredAt: assertIso(input.occurredAt),
      note: cleanText(input.note),
      categoryId: input.categoryId ? assertId(input.categoryId, 'Pos tabungan') : null,
      fee: input.fee ? assertAmount(input.fee, 'Biaya admin') : 0,
      feeCategoryId: input.fee ? assertId(input.feeCategoryId, 'Pos biaya admin') : null,
    }
  })
  .handler(async ({ data }) => {
    const { error } = await getSupabaseServerClient().rpc('create_transfer', {
      p_from_wallet_id: data.fromWalletId,
      p_to_wallet_id: data.toWalletId,
      p_amount: data.amount,
      p_occurred_at: data.occurredAt,
      p_note: data.note,
      // Types hasil generate menganggap parameter wajib, padahal SQL menerima null.
      p_category_id: data.categoryId as string,
      p_fee: data.fee,
      p_fee_category_id: data.feeCategoryId as string,
    })
    if (error) throw new Error(error.message)
  })

export type UpdateTransactionInput = {
  id: string
  amount: number
  categoryId: string | null
  walletId: string
  occurredAt: string
  note: string
}

/** Ubah nominal/pos/rekening/waktu/catatan pengeluaran atau pemasukan (satu baris). */
export const updateTransaction = createServerFn({ method: 'POST' })
  .validator((input: UpdateTransactionInput): UpdateTransactionInput => ({
    id: assertId(input.id, 'Transaksi'),
    amount: assertAmount(input.amount),
    categoryId: input.categoryId === null ? null : assertId(input.categoryId, 'Pos'),
    walletId: assertId(input.walletId, 'Rekening'),
    occurredAt: assertIso(input.occurredAt),
    note: cleanText(input.note, 240),
  }))
  .handler(async ({ data }) => {
    const supabase = getSupabaseServerClient()
    const { data: tx, error: readError } = await supabase.from('transactions').select('type').eq('id', data.id).maybeSingle()
    if (readError) throw new Error(readError.message)
    // Transfer punya alur sendiri; penyesuaian saldo memang nggak bisa diedit (cuma dihapus).
    if (!tx || tx.type === 'transfer' || tx.type === 'adjustment') throw new Error('Transaksi ini nggak bisa diubah di sini')
    const { error } = await supabase
      .from('transactions')
      .update({
        amount: data.amount,
        category_id: tx.type === 'expense' ? data.categoryId : null,
        wallet_id: data.walletId,
        occurred_at: data.occurredAt,
        note: data.note || null,
      })
      .eq('id', data.id)
    if (error) throw new Error(error.message)
  })

/** RPC `delete_transaction`: draft asal jadi `discarded` supaya struknya bisa ditangkap ulang. */
export const deleteTransaction = createServerFn({ method: 'POST' })
  .validator((id: string) => assertId(id, 'Transaksi'))
  .handler(async ({ data }) => {
    const { error } = await getSupabaseServerClient().rpc('delete_transaction', { p_transaction_id: data })
    if (error) throw new Error(error.message)
  })
