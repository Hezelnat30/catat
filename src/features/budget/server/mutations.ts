import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import { assertAmount, assertId } from '@/lib/validate'

type BudgetItem = { categoryId: string; amount: number }

function toItems(items: unknown): BudgetItem[] {
  if (!Array.isArray(items) || items.length === 0 || items.length > 100) throw new Error('Daftar pos nggak valid')
  return items.map((item: BudgetItem) => {
    if (!Number.isSafeInteger(item?.amount) || item.amount < 0) throw new Error('Nominal anggaran nggak valid')
    return { categoryId: assertId(item.categoryId, 'Pos'), amount: item.amount }
  })
}

function toRpcItems(items: BudgetItem[]) {
  return items.map((item) => ({ category_id: item.categoryId, amount: item.amount }))
}

export type SaveBudgetsInput = { target: 'current' | 'next'; cycleId: string; items: BudgetItem[] }

/** Anggaran siklus berjalan (`save_budgets`) atau rencana siklus depan (`save_next_budgets`). */
export const saveBudgets = createServerFn({ method: 'POST' })
  .validator((input: SaveBudgetsInput): SaveBudgetsInput => ({
    target: input.target === 'next' ? 'next' : 'current',
    cycleId: assertId(input.cycleId, 'Siklus'),
    items: toItems(input.items),
  }))
  .handler(async ({ data }) => {
    const supabase = getSupabaseServerClient()
    const { error } =
      data.target === 'next'
        ? await supabase.rpc('save_next_budgets', { p_items: toRpcItems(data.items) })
        : await supabase.rpc('save_budgets', { p_cycle_id: data.cycleId, p_items: toRpcItems(data.items) })
    if (error) throw new Error(error.message)
  })

/** Gajian berikutnya maju/mundur manual. `null` = balik ke aturan biasa. */
export const setNextPayday = createServerFn({ method: 'POST' })
  .validator((payDate: string | null): string | null => {
    if (payDate === null) return null
    if (typeof payDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(payDate)) throw new Error('Tanggal nggak valid')
    return payDate
  })
  .handler(async ({ data }) => {
    // Types hasil generate menganggap parameter wajib string, padahal SQL menerima null (= reset).
    const { error } = await getSupabaseServerClient().rpc('set_next_payday', { p_pay_date: data as string })
    if (error) throw new Error(error.message)
  })

export type ConfirmSalaryInput = { cycleId: string; amount: number; walletId: string }

/** Isi gaji siklus + transaksi income (`confirm_salary`). */
export const confirmSalary = createServerFn({ method: 'POST' })
  .validator((input: ConfirmSalaryInput): ConfirmSalaryInput => ({
    cycleId: assertId(input.cycleId, 'Siklus'),
    amount: assertAmount(input.amount, 'Nominal gaji'),
    walletId: assertId(input.walletId, 'Rekening'),
  }))
  .handler(async ({ data }) => {
    const { error } = await getSupabaseServerClient().rpc('confirm_salary', {
      p_cycle_id: data.cycleId,
      p_amount: data.amount,
      p_wallet_id: data.walletId,
    })
    if (error) throw new Error(error.message)
  })
