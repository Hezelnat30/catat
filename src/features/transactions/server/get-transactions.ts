import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import type { TransactionListItem } from '../types'
import { toTransactionType } from './to-transaction-type'

/** Satu halaman infinite scroll. */
export const TRANSACTIONS_PAGE_SIZE = 30

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type TransactionFilter = {
  walletId: string | null
  type: 'expense' | 'income' | null
  /** ISO: cuma transaksi sejak waktu ini (link "sejak dicocokkan" di Cocokkan saldo). */
  since?: string | null
}

/** Posisi baris terakhir halaman sebelumnya (keyset: occurred_at desc, id desc). */
export type TransactionCursor = { occurredAt: string; id: string }

export type TransactionPage = { items: TransactionListItem[]; nextCursor: TransactionCursor | null }

type PageInput = TransactionFilter & { cursor: TransactionCursor | null }

function toCursor(value: unknown): TransactionCursor | null {
  if (!value || typeof value !== 'object') return null
  const { occurredAt, id } = value as Record<string, unknown>
  if (typeof id !== 'string' || !UUID.test(id) || typeof occurredAt !== 'string' || Number.isNaN(Date.parse(occurredAt))) {
    return null
  }
  return { occurredAt: new Date(occurredAt).toISOString(), id }
}

/**
 * Transaksi terbaru per halaman, pakai keyset pagination (bukan offset) supaya stabil walau
 * ada transaksi baru masuk di tengah scroll. Filter rekening ikut asal/tujuan transfer.
 */
export const getTransactions = createServerFn({ method: 'GET' })
  .validator(
    (input: PageInput): PageInput => ({
      // UUID divalidasi karena ikut dirangkai ke string filter PostgREST.
      walletId: typeof input?.walletId === 'string' && UUID.test(input.walletId) ? input.walletId : null,
      type: input?.type === 'expense' || input?.type === 'income' ? input.type : null,
      since: typeof input?.since === 'string' && !Number.isNaN(Date.parse(input.since)) ? new Date(input.since).toISOString() : null,
      cursor: toCursor(input?.cursor),
    }),
  )
  .handler(async ({ data: { walletId, type, since, cursor } }): Promise<TransactionPage> => {
    const supabase = getSupabaseServerClient()
    let query = supabase
      .from('transactions')
      .select('id, type, direction, amount, merchant, note, occurred_at, wallet_id, from_wallet_id, to_wallet_id, category_id')
      .order('occurred_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(TRANSACTIONS_PAGE_SIZE + 1)
    if (type) query = query.eq('type', type)
    if (since) query = query.gte('occurred_at', since)
    const walletCondition = walletId
      ? `wallet_id.eq.${walletId},from_wallet_id.eq.${walletId},to_wallet_id.eq.${walletId}`
      : null
    const cursorCondition = cursor
      ? `occurred_at.lt.${cursor.occurredAt},and(occurred_at.eq.${cursor.occurredAt},id.lt.${cursor.id})`
      : null
    // Dua kondisi OR digabung jadi satu filter bersarang (satu parameter `or`).
    if (walletCondition && cursorCondition) {
      query = query.or(`and(or(${walletCondition}),or(${cursorCondition}))`)
    } else if (walletCondition || cursorCondition) {
      query = query.or((walletCondition ?? cursorCondition) as string)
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

    const rows = transactions.data ?? []
    const pageRows = rows.slice(0, TRANSACTIONS_PAGE_SIZE)
    const items = pageRows.map((t): TransactionListItem => {
      const { type, direction } = toTransactionType(t.type, t.direction)
      const category = t.category_id ? (categoryName.get(t.category_id) ?? null) : null
      const walletLabel =
        type === 'transfer'
          ? `${walletName.get(t.from_wallet_id ?? '') ?? '?'} → ${walletName.get(t.to_wallet_id ?? '') ?? '?'}`
          : (walletName.get(t.wallet_id ?? '') ?? '?')
      if (type === 'adjustment') {
        return {
          id: t.id,
          type,
          direction,
          amount: t.amount,
          title: 'Penyesuaian saldo',
          categoryName: 'Nggak masuk anggaran',
          walletLabel,
          occurredAt: t.occurred_at,
        }
      }
      const fallbackTitle = type === 'transfer' ? 'Transfer' : type === 'income' ? 'Pemasukan' : (category ?? 'Pengeluaran')
      return {
        id: t.id,
        type,
        direction,
        amount: t.amount,
        title: t.merchant ?? t.note ?? fallbackTitle,
        categoryName: type === 'transfer' ? 'Transfer' : type === 'income' ? 'Pemasukan' : category,
        walletLabel,
        occurredAt: t.occurred_at,
      }
    })
    const last = pageRows[pageRows.length - 1]
    return {
      items,
      nextCursor: rows.length > TRANSACTIONS_PAGE_SIZE && last ? { occurredAt: last.occurred_at, id: last.id } : null,
    }
  })
