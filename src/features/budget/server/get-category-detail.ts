import { createServerFn } from '@tanstack/react-start'
import { toCategoryKind } from '@/features/cycle/server/get-money-summary'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import { assertId } from '@/lib/validate'
import type { CategoryDetail } from '../types'

type Input = { cycleId: string; categoryId: string }

/** Batas aman: satu pos dalam satu siklus jarang lewat ini, jadi tanpa pagination. */
const LIMIT = 300

/** Sisa satu pos di satu siklus + semua pengeluarannya (tanggal Jakarta, terbaru dulu). */
export const getCategoryDetail = createServerFn({ method: 'GET' })
  .validator((input: Input): Input => ({
    cycleId: assertId(input.cycleId, 'Siklus'),
    categoryId: assertId(input.categoryId, 'Pos'),
  }))
  .handler(async ({ data: { cycleId, categoryId } }): Promise<CategoryDetail> => {
    const supabase = getSupabaseServerClient()
    const [cycle, spend, wallets, plan] = await Promise.all([
      supabase.from('cycles').select('id, starts_on, ends_on').eq('id', cycleId).single(),
      supabase
        .from('cycle_category_spend')
        .select('category_name, kind, budget, spent, remaining')
        .eq('cycle_id', cycleId)
        .eq('category_id', categoryId)
        .maybeSingle(),
      supabase.from('wallets').select('id, name'),
      supabase.from('next_budgets').select('category_id').eq('category_id', categoryId).maybeSingle(),
    ])
    for (const result of [cycle, spend, wallets, plan]) {
      if (result.error) throw new Error(result.error.message)
    }
    if (!cycle.data || !spend.data) throw new Error('Pos nggak ketemu')

    const { data: rows, error } = await supabase
      .from('transactions')
      .select('id, type, amount, merchant, note, occurred_at, wallet_id, from_wallet_id, to_wallet_id')
      // Pos tabungan terisi dari transfer ber-pos; pos lain dari pengeluaran.
      .in('type', ['expense', 'transfer'])
      .eq('category_id', categoryId)
      .gte('occurred_at', `${cycle.data.starts_on}T00:00:00+07:00`)
      .lt('occurred_at', `${cycle.data.ends_on}T00:00:00+07:00`)
      .order('occurred_at', { ascending: false })
      .limit(LIMIT)
    if (error) throw new Error(error.message)

    const walletName = new Map((wallets.data ?? []).map((w) => [w.id, w.name]))
    const name = spend.data.category_name ?? 'Pos'
    return {
      categoryId,
      name,
      kind: toCategoryKind(spend.data.kind),
      planned: !!plan.data,
      budget: spend.data.budget ?? 0,
      spent: spend.data.spent ?? 0,
      remaining: spend.data.remaining ?? 0,
      cycle: { id: cycle.data.id, startsOn: cycle.data.starts_on, endsOn: cycle.data.ends_on },
      transactions: (rows ?? []).map((t) => ({
        id: t.id,
        title: t.merchant ?? t.note ?? (t.type === 'transfer' ? `Dari ${walletName.get(t.from_wallet_id ?? '') ?? '?'}` : name),
        walletName: walletName.get((t.type === 'transfer' ? t.to_wallet_id : t.wallet_id) ?? '') ?? '?',
        amount: t.amount,
        occurredAt: t.occurred_at,
      })),
    }
  })
