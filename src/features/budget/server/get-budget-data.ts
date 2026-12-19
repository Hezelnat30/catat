import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import { computePayday } from '@/lib/cycle'
import { toJakartaDate } from '@/lib/date'
import { assertId } from '@/lib/validate'
import type { BudgetData, BudgetRow } from '../types'

type Input = { cycleId: string; currentCycleId: string }

/** Data halaman Anggaran untuk satu siklus (lewat sesi user, kena RLS). */
export const getBudgetData = createServerFn({ method: 'GET' })
  .validator((input: Input): Input => ({
    cycleId: assertId(input.cycleId, 'Siklus'),
    currentCycleId: assertId(input.currentCycleId, 'Siklus'),
  }))
  .handler(async ({ data: { cycleId, currentCycleId } }): Promise<BudgetData> => {
    const supabase = getSupabaseServerClient()
    const isCurrent = cycleId === currentCycleId

    const [cycles, spend, categories, profile, wallets, plan] = await Promise.all([
      supabase
        .from('cycles')
        .select('id, starts_on, ends_on, nominal_payday, salary_amount, salary_confirmed_at')
        .order('starts_on'),
      supabase
        .from('cycle_category_spend')
        .select('category_id, category_name, kind, budget, spent, remaining, sort')
        .eq('cycle_id', cycleId)
        .order('sort'),
      supabase.from('categories').select('id, due_day'),
      supabase.from('profiles').select('payday_day, salary_wallet_id').maybeSingle(),
      supabase.from('wallets').select('id, name').is('archived_at', null).order('sort'),
      supabase.from('next_budgets').select('category_id, amount'),
    ])
    for (const result of [cycles, spend, categories, profile, wallets, plan]) {
      if (result.error) throw new Error(result.error.message)
    }

    const list = cycles.data ?? []
    const index = list.findIndex((c) => c.id === cycleId)
    const row = list[index]
    if (!row) throw new Error('Siklus nggak ketemu')

    const dueDay = new Map((categories.data ?? []).map((c) => [c.id, c.due_day]))
    const rows: BudgetRow[] = (spend.data ?? []).flatMap((c) =>
      c.category_id && c.category_name
        ? [
            {
              categoryId: c.category_id,
              name: c.category_name,
              kind: c.kind === 'fixed' ? ('fixed' as const) : ('flexible' as const),
              dueDay: dueDay.get(c.category_id) ?? null,
              budget: c.budget ?? 0,
              spent: c.spent ?? 0,
              remaining: c.remaining ?? 0,
            },
          ]
        : [],
    )

    const lastSalary =
      list
        .slice(0, index + 1)
        .reverse()
        .find((c) => c.salary_amount)?.salary_amount ?? null

    let nextPayday: BudgetData['nextPayday'] = null
    const day = profile.data?.payday_day
    if (isCurrent && day) {
      // Bulan gajian berikutnya = bulan setelah tanggal nominal siklus ini.
      const nominalDate = new Date(`${row.nominal_payday}T00:00:00Z`)
      const year = nominalDate.getUTCFullYear()
      const month = nominalDate.getUTCMonth() + 1
      const nominal = computePayday({ day, rule: 'tetap' }, year + Math.floor(month / 12), month % 12)
      const monthStart = `${nominal.slice(0, 7)}-01`
      const { data: override } = await supabase
        .from('payday_overrides')
        .select('id')
        .eq('month', monthStart)
        .maybeSingle()
      nextPayday = { date: row.ends_on, nominal, isOverride: !!override }
    }

    return {
      today: toJakartaDate(),
      cycle: {
        id: row.id,
        startsOn: row.starts_on,
        endsOn: row.ends_on,
        salaryAmount: row.salary_amount,
        salaryConfirmedAt: row.salary_confirmed_at,
      },
      isCurrent,
      prevCycleId: list[index - 1]?.id ?? null,
      nextCycleId: list[index + 1]?.id ?? null,
      rows,
      lastSalary,
      salaryWalletId: profile.data?.salary_wallet_id ?? null,
      wallets: wallets.data ?? [],
      nextPayday,
      plan: Object.fromEntries((plan.data ?? []).map((p) => [p.category_id, p.amount])),
    }
  })
