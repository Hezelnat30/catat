import { createServerFn } from '@tanstack/react-start'
import { toCategoryKind } from '@/features/cycle/server/get-money-summary'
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

  const [wallets, profile, cycle, receiptBanks] = await Promise.all([
    supabase
      .from('wallets')
      .select('id, name, bank_code, role, last4, opening_balance, kind')
      .is('archived_at', null)
      .order('sort'),
    supabase.from('profiles').select('payday_day, payday_weekend_rule, salary_wallet_id').maybeSingle(),
    supabase.from('cycles').select('id').order('starts_on', { ascending: false }).limit(1).maybeSingle(),
    supabase.from('banks').select('name').eq('receipt_supported', true).eq('is_active', true).order('sort'),
  ])
  if (wallets.error) throw new Error(wallets.error.message)
  if (profile.error) throw new Error(profile.error.message)
  if (cycle.error) throw new Error(cycle.error.message)
  if (receiptBanks.error) throw new Error(receiptBanks.error.message)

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
        kind: toCategoryKind(row.categories.kind),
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
      bankCode: w.bank_code,
      role: w.role,
      last4: w.last4,
      openingBalance: w.opening_balance,
      kind: w.kind === 'savings' ? 'savings' : 'regular',
    })),
    payday: {
      day: profile.data?.payday_day ?? null,
      rule: toWeekendRule(profile.data?.payday_weekend_rule ?? 'maju'),
      salaryWalletId: profile.data?.salary_wallet_id ?? null,
    },
    receiptBanks: receiptBanks.data.map((b) => b.name),
    budgets,
  }
})
