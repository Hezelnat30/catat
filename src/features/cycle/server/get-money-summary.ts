import { createServerFn } from '@tanstack/react-start'
import type { ParsedReceipt } from '@/features/capture/types'
import type { DraftSummary, MoneySummary } from '@/features/transactions/types'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import type { CategoryKind } from '@/lib/budget'
import { getCycleForDate, type WeekendRule } from '@/lib/cycle'
import { addDays, daysBetween, toJakartaDate } from '@/lib/date'

export function toCategoryKind(kind: string | null): CategoryKind {
  return kind === 'fixed' || kind === 'saving' ? kind : 'flexible'
}

function toParsed(value: unknown): ParsedReceipt | null {
  return value && typeof value === 'object' ? (value as ParsedReceipt) : null
}

/** Satu baris per hari siklus (hari tanpa pengeluaran = 0), dijumlah per tanggal Jakarta. */
function toDailySpend(startsOn: string, endsOn: string, rows: { amount: number; occurred_at: string }[]) {
  const totals = new Map<string, number>()
  for (const row of rows) {
    const date = toJakartaDate(new Date(row.occurred_at))
    totals.set(date, (totals.get(date) ?? 0) + row.amount)
  }
  const days: { date: string; amount: number }[] = []
  for (let i = 0; i < daysBetween(startsOn, endsOn); i++) {
    const date = addDays(startsOn, i)
    days.push({ date, amount: totals.get(date) ?? 0 })
  }
  return days
}

/** Siklus berjalan + saldo + sisa pos + draft pending. Lewat sesi user (kena RLS). */
export const getMoneySummary = createServerFn({ method: 'GET' })
  .validator((cycleId: string): string => {
    if (typeof cycleId !== 'string' || !cycleId) throw new Error('Siklus nggak valid')
    return cycleId
  })
  .handler(async ({ data: cycleId }): Promise<MoneySummary> => {
    const supabase = getSupabaseServerClient()
    const { data: cycleRow, error: cycleError } = await supabase
      .from('cycles')
      .select('id, starts_on, ends_on')
      .eq('id', cycleId)
      .single()
    if (cycleError) throw new Error(cycleError.message)

    const [spend, balances, wallets, drafts, profile, categories, expenses] = await Promise.all([
      supabase
        .from('cycle_category_spend')
        .select('category_id, category_name, kind, budget, spent, remaining, sort')
        .eq('cycle_id', cycleId)
        .order('sort'),
      supabase.from('wallet_balances').select('wallet_id, name, balance, kind').is('archived_at', null),
      supabase.from('wallets').select('id, sort').is('archived_at', null).order('sort'),
      supabase
        .from('drafts')
        .select('id, parsed, parse_status, received_at, suggested_category_id, suggested_wallet_id')
        .eq('status', 'pending')
        .order('received_at'),
      supabase.from('profiles').select('payday_day, payday_weekend_rule').maybeSingle(),
      supabase.from('categories').select('id, default_wallet_id').not('default_wallet_id', 'is', null),
      // Batas siklus = tengah malam Jakarta (PRD bagian 3.2).
      supabase
        .from('transactions')
        .select('amount, occurred_at')
        .eq('type', 'expense')
        .gte('occurred_at', `${cycleRow.starts_on}T00:00:00+07:00`)
        .lt('occurred_at', `${cycleRow.ends_on}T00:00:00+07:00`),
    ])
    for (const result of [spend, balances, wallets, drafts, profile, categories, expenses]) {
      if (result.error) throw new Error(result.error.message)
    }

    const today = toJakartaDate()
    const order = new Map(wallets.data?.map((w, i) => [w.id, i]))
    const walletList = (balances.data ?? [])
      .flatMap((w) => (w.wallet_id && w.name ? [{ id: w.wallet_id, name: w.name, balance: w.balance ?? 0, kind: w.kind === 'savings' ? ('savings' as const) : ('regular' as const) }] : []))
      .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
    const spendList = (spend.data ?? []).flatMap((c) =>
      c.category_id && c.category_name
        ? [
            {
              categoryId: c.category_id,
              name: c.category_name,
              kind: toCategoryKind(c.kind),
              budget: c.budget ?? 0,
              spent: c.spent ?? 0,
              remaining: c.remaining ?? 0,
            },
          ]
        : [],
    )

    const draftList: DraftSummary[] = (drafts.data ?? []).map((d) => {
      const parsed = toParsed(d.parsed)
      return {
        id: d.id,
        kind: parsed?.kind === 'transfer' ? 'transfer' : 'expense',
        merchant: parsed?.merchant ?? null,
        amount: parsed?.amount ?? null,
        parseStatus: d.parse_status === 'ok' || d.parse_status === 'partial' ? d.parse_status : 'failed',
        occurredAt: parsed?.occurredAt ?? d.received_at,
        categoryName: spendList.find((c) => c.categoryId === d.suggested_category_id)?.name ?? null,
        walletName: walletList.find((w) => w.id === d.suggested_wallet_id)?.name ?? null,
      }
    })

    const day = profile.data?.payday_day
    const rule = (profile.data?.payday_weekend_rule ?? 'maju') as WeekendRule
    const nextNominalPayday = day ? getCycleForDate({ day, rule }, today).nextNominalPayday : null

    return {
      today,
      cycle: { id: cycleRow.id, startsOn: cycleRow.starts_on, endsOn: cycleRow.ends_on },
      nextNominalPayday,
      spend: spendList,
      categoryWallet: Object.fromEntries(
        (categories.data ?? []).flatMap((c) => (c.default_wallet_id ? [[c.id, c.default_wallet_id]] : [])),
      ),
      wallets: walletList,
      drafts: draftList,
      dailySpend: toDailySpend(cycleRow.starts_on, cycleRow.ends_on, expenses.data ?? []),
    }
  })
