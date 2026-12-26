import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import { assertAmount, assertId, cleanText } from '@/lib/validate'

export type UpdateCategoryAndBudgetInput = {
  cycleId: string
  categoryId: string
  name: string
  amount: number
  forward: boolean
  /** Kosong = jenis nggak berubah. */
  kind?: 'fixed' | 'flexible'
}

/** Ubah nama, jenis (Utama/Sekunder), dan anggaran pos secara atomik (`update_category_and_budget`). */
export const updateCategoryAndBudget = createServerFn({ method: 'POST' })
  .validator((input: UpdateCategoryAndBudgetInput): UpdateCategoryAndBudgetInput => {
    const name = cleanText(input?.name, 40)
    if (!name) throw new Error('Nama pos kosong')
    if (!Number.isSafeInteger(input.amount) || input.amount < 0) throw new Error('Nominal anggaran nggak valid')
    return {
      cycleId: assertId(input.cycleId, 'Siklus'),
      categoryId: assertId(input.categoryId, 'Pos'),
      name,
      amount: input.amount,
      forward: input.forward === true,
      kind: input.kind === 'fixed' || input.kind === 'flexible' ? input.kind : undefined,
    }
  })
  .handler(async ({ data }) => {
    const { error } = await getSupabaseServerClient().rpc('update_category_and_budget', {
      p_cycle_id: data.cycleId,
      p_category_id: data.categoryId,
      p_name: data.name,
      p_amount: data.amount,
      p_forward: data.forward,
      p_kind: data.kind,
    })
    if (error) throw new Error(error.message)
  })

/** Hapus pos dari anggaran (`archive_category`). Transaksinya tetap ada. */
export const archiveCategory = createServerFn({ method: 'POST' })
  .validator((categoryId: string): string => assertId(categoryId, 'Pos'))
  .handler(async ({ data }) => {
    const { error } = await getSupabaseServerClient().rpc('archive_category', { p_category_id: data })
    if (error) throw new Error(error.message)
  })

export type AddCategoryInput = { cycleId: string; name: string; kind: 'fixed' | 'flexible' | 'saving'; amount: number }

/** Pos baru + anggarannya di siklus ini (`add_category`). */
export const addCategory = createServerFn({ method: 'POST' })
  .validator((input: AddCategoryInput): AddCategoryInput => {
    const name = cleanText(input?.name, 40)
    if (!name) throw new Error('Nama pos kosong')
    if (!Number.isSafeInteger(input.amount) || input.amount < 0) throw new Error('Nominal anggaran nggak valid')
    return { cycleId: assertId(input.cycleId, 'Siklus'), name, kind: input.kind === 'fixed' || input.kind === 'saving' ? input.kind : 'flexible', amount: input.amount }
  })
  .handler(async ({ data }): Promise<string> => {
    const { data: id, error } = await getSupabaseServerClient().rpc('add_category', {
      p_cycle_id: data.cycleId,
      p_name: data.name,
      p_kind: data.kind,
      p_amount: data.amount,
    })
    if (error) throw new Error(error.message)
    return id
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

export type SaveNextPlanInput = {
  items: { categoryId: string; amount: number }[]
  newPos: { name: string; kind: 'fixed' | 'flexible' | 'saving'; amount: number }[]
}

function toAmount(value: unknown): number {
  if (!Number.isSafeInteger(value) || (value as number) < 0) throw new Error('Nominal anggaran nggak valid')
  return value as number
}

/** Rencana siklus depan, disimpan sekaligus (`save_next_plan`): nominal semua pos + pos baru. */
export const saveNextPlan = createServerFn({ method: 'POST' })
  .validator((input: SaveNextPlanInput): SaveNextPlanInput => {
    if (!Array.isArray(input?.items) || input.items.length > 100) throw new Error('Daftar pos nggak valid')
    if (!Array.isArray(input.newPos) || input.newPos.length > 20) throw new Error('Pos baru kebanyakan')
    return {
      items: input.items.map((item) => ({ categoryId: assertId(item.categoryId, 'Pos'), amount: toAmount(item.amount) })),
      newPos: input.newPos.map((pos) => {
        const name = cleanText(pos.name, 40)
        if (!name) throw new Error('Nama pos baru kosong')
        const kind = pos.kind === 'fixed' || pos.kind === 'saving' ? pos.kind : 'flexible'
        return { name, kind, amount: toAmount(pos.amount) }
      }),
    }
  })
  .handler(async ({ data }) => {
    const { error } = await getSupabaseServerClient().rpc('save_next_plan', {
      p_items: data.items.map((item) => ({ category_id: item.categoryId, amount: item.amount })),
      p_new: data.newPos,
    })
    if (error) throw new Error(error.message)
  })
