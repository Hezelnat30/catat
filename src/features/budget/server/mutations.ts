import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import { assertAmount, assertId, cleanText } from '@/lib/validate'

export type SetCategoryBudgetInput = { cycleId: string; categoryId: string; amount: number; forward: boolean }

/**
 * Ubah anggaran satu pos (`set_category_budget`). `forward` = bulan ini dan seterusnya; false =
 * cuma siklus ini, siklus depan balik ke angka sebelumnya.
 */
export const setCategoryBudget = createServerFn({ method: 'POST' })
  .validator((input: SetCategoryBudgetInput): SetCategoryBudgetInput => {
    if (!Number.isSafeInteger(input?.amount) || input.amount < 0) throw new Error('Nominal anggaran nggak valid')
    return {
      cycleId: assertId(input.cycleId, 'Siklus'),
      categoryId: assertId(input.categoryId, 'Pos'),
      amount: input.amount,
      forward: input.forward === true,
    }
  })
  .handler(async ({ data }) => {
    const { error } = await getSupabaseServerClient().rpc('set_category_budget', {
      p_cycle_id: data.cycleId,
      p_category_id: data.categoryId,
      p_amount: data.amount,
      p_forward: data.forward,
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

export type AddCategoryInput = { cycleId: string; name: string; kind: 'fixed' | 'flexible'; amount: number }

/** Pos baru + anggarannya di siklus ini (`add_category`). */
export const addCategory = createServerFn({ method: 'POST' })
  .validator((input: AddCategoryInput): AddCategoryInput => {
    const name = cleanText(input?.name, 40)
    if (!name) throw new Error('Nama pos kosong')
    if (!Number.isSafeInteger(input.amount) || input.amount < 0) throw new Error('Nominal anggaran nggak valid')
    return { cycleId: assertId(input.cycleId, 'Siklus'), name, kind: input.kind === 'fixed' ? 'fixed' : 'flexible', amount: input.amount }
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
