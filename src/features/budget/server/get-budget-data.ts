import { createServerFn } from '@tanstack/react-start'
import { toCategoryKind } from '@/features/cycle/server/get-money-summary'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import { computePayday, type WeekendRule } from '@/lib/cycle'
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
      supabase.from('categories').select('id, name, kind, due_day, sort, archived_at, active_from').order('sort'),
      supabase.from('profiles').select('payday_day, payday_weekend_rule, salary_wallet_id').maybeSingle(),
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
              kind: toCategoryKind(c.kind),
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
    let planPeriod: BudgetData['planPeriod'] = null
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
      // Akhir siklus depan = gajian sebulan setelahnya (override bulan itu belum diketahui).
      const next = new Date(`${nominal}T00:00:00Z`)
      const nextMonth = next.getUTCMonth() + 1
      const rule = (profile.data?.payday_weekend_rule ?? 'maju') as WeekendRule
      planPeriod = {
        startsOn: row.ends_on,
        endsOn: computePayday({ day, rule }, next.getUTCFullYear() + Math.floor(nextMonth / 12), nextMonth % 12),
      }
    }

    const planBase: BudgetData['planBase'] = []
    if (isCurrent) {
      const budgetOf = new Map(rows.map((r) => [r.categoryId, r.budget]))
      for (const c of categories.data ?? []) {
        if (c.archived_at) continue
        const active = !c.active_from || c.active_from <= row.starts_on
        const upcoming = !!c.active_from && c.active_from > row.starts_on
        if (active || upcoming) {
          planBase.push({ categoryId: c.id, name: c.name, kind: toCategoryKind(c.kind), current: active ? (budgetOf.get(c.id) ?? 0) : 0 })
        }
      }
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
      cycles: [...list].reverse().map((c) => ({ id: c.id, startsOn: c.starts_on, endsOn: c.ends_on })),
      planBase,
      planPeriod,
    }
  })
