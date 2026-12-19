import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import type { WeekendRule } from '@/lib/cycle'
import { toJakartaDate } from '@/lib/date'
import type { SetupState } from '../types'

function toWeekendRule(value: string): WeekendRule {
  return value === 'mundur' || value === 'tetap' ? value : 'maju'
}

/** Data setup milik user yang login. Semua query lewat sesi user, jadi dibatasi RLS. */
export const getSetupState = createServerFn({ method: 'GET' }).handler(async (): Promise<SetupState> => {
  const supabase = getSupabaseServerClient()

  const [wallets, profile, cycle] = await Promise.all([
    supabase
      .from('wallets')
      .select('id, name, role, last4, opening_balance')
      .is('archived_at', null)
      .order('sort'),
    supabase.from('profiles').select('payday_day, payday_weekend_rule, salary_wallet_id').maybeSingle(),
    supabase.from('cycles').select('id').order('starts_on', { ascending: false }).limit(1).maybeSingle(),
  ])
  if (wallets.error) throw new Error(wallets.error.message)
  if (profile.error) throw new Error(profile.error.message)
  if (cycle.error) throw new Error(cycle.error.message)

  let budgets: SetupState['budgets'] = []
  if (cycle.data) {
    const { data, error } = await supabase
      .from('budgets')
      .select('amount, categories!inner(name, kind, default_wallet_id, is_system, sort, archived_at)')
      .eq('cycle_id', cycle.data.id)
      .is('categories.archived_at', null)
    if (error) throw new Error(error.message)
    budgets = data
      .sort((a, b) => a.categories.sort - b.categories.sort)
      .map((row) => ({
        name: row.categories.name,
        kind: row.categories.kind === 'fixed' ? 'fixed' : 'flexible',
        amount: row.amount,
        walletId: row.categories.default_wallet_id,
        isSystem: row.categories.is_system,
      }))
  }

  return {
    today: toJakartaDate(),
    wallets: wallets.data.map((w) => ({
      id: w.id,
      name: w.name,
      role: w.role,
      last4: w.last4,
      openingBalance: w.opening_balance,
    })),
    payday: {
      day: profile.data?.payday_day ?? null,
      rule: toWeekendRule(profile.data?.payday_weekend_rule ?? 'maju'),
      salaryWalletId: profile.data?.salary_wallet_id ?? null,
    },
    budgets,
  }
})
