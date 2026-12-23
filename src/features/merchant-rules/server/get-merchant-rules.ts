import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import type { MerchantRuleItem } from '../types'

/** Ingatan merchant milik user (RLS), terakhir dipakai dulu. Nama pos/rekening dicocokkan di sini. */
export const getMerchantRules = createServerFn({ method: 'GET' }).handler(async (): Promise<MerchantRuleItem[]> => {
  const supabase = getSupabaseServerClient()
  const [rules, categories, wallets] = await Promise.all([
    supabase
      .from('merchant_rules')
      .select('id, display_name, category_id, wallet_id, confirm_count, last_confirmed_at')
      .order('last_confirmed_at', { ascending: false })
      .limit(500),
    supabase.from('categories').select('id, name'),
    supabase.from('wallets').select('id, name'),
  ])
  if (rules.error) throw new Error(rules.error.message)
  if (categories.error) throw new Error(categories.error.message)
  if (wallets.error) throw new Error(wallets.error.message)

  const categoryName = new Map(categories.data.map((c) => [c.id, c.name]))
  const walletName = new Map(wallets.data.map((w) => [w.id, w.name]))
  return rules.data.map((rule) => ({
    id: rule.id,
    displayName: rule.display_name,
    categoryName: categoryName.get(rule.category_id) ?? '—',
    walletName: walletName.get(rule.wallet_id) ?? '—',
    confirmCount: rule.confirm_count,
    lastConfirmedAt: rule.last_confirmed_at,
  }))
})
