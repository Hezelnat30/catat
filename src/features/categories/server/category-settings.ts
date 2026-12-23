import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import { assertId } from '@/lib/validate'
import type { CategorySettingsData } from '../types'

/** Pos aktif urut `sort` + rekening aktif. Lewat sesi user (RLS). */
export const getCategorySettings = createServerFn({ method: 'GET' }).handler(async (): Promise<CategorySettingsData> => {
  const supabase = getSupabaseServerClient()
  const [categories, wallets] = await Promise.all([
    supabase.from('categories').select('id, name, kind, default_wallet_id, due_day').is('archived_at', null).order('sort'),
    supabase.from('wallets').select('id, name').is('archived_at', null).order('sort'),
  ])
  if (categories.error) throw new Error(categories.error.message)
  if (wallets.error) throw new Error(wallets.error.message)

  return {
    categories: categories.data.map((c) => ({
      id: c.id,
      name: c.name,
      kind: c.kind === 'fixed' || c.kind === 'saving' ? c.kind : 'flexible',
      defaultWalletId: c.default_wallet_id,
      dueDay: c.due_day,
    })),
    wallets: wallets.data,
  }
})

/** RPC `reorder_categories`: semua pos aktif dalam urutan baru, satu transaksi. */
export const reorderCategories = createServerFn({ method: 'POST' })
  .validator((ids: string[]): string[] => {
    if (!Array.isArray(ids) || ids.length === 0 || ids.length > 100) throw new Error('Daftar pos nggak valid')
    return ids.map((id) => assertId(id, 'Pos'))
  })
  .handler(async ({ data }) => {
    const { error } = await getSupabaseServerClient().rpc('reorder_categories', { p_ids: data })
    if (error) throw new Error(error.message)
  })

type UpdateInput = { categoryId: string; defaultWalletId: string | null; dueDay: number | null }

/** RPC `update_category_settings`: rekening default + tanggal jatuh tempo (pos Utama). */
export const updateCategorySettings = createServerFn({ method: 'POST' })
  .validator((input: UpdateInput): UpdateInput => {
    const dueDay = input?.dueDay ?? null
    if (dueDay !== null && (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31)) throw new Error('Tanggal jatuh tempo nggak valid')
    return {
      categoryId: assertId(input.categoryId, 'Pos'),
      defaultWalletId: input.defaultWalletId ? assertId(input.defaultWalletId, 'Rekening') : null,
      dueDay,
    }
  })
  .handler(async ({ data }) => {
    const { error } = await getSupabaseServerClient().rpc('update_category_settings', {
      p_category_id: data.categoryId,
      // Types hasil generate menganggap parameter wajib, padahal SQL menerima null (= kosongkan).
      p_default_wallet_id: data.defaultWalletId as string,
      p_due_day: data.dueDay as number,
    })
    if (error) throw new Error(error.message)
  })
