import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import type { WeekendRule } from '@/lib/cycle'
import { SETUP_STEPS } from '../constants'
import type { SetupBudgetItem, SetupStep } from '../types'

// Semua simpan setup lewat RPC security invoker dengan sesi user: user_id dari auth.uid()
// di database, nggak pernah dari body request.

export type WalletInput =
  | { kind: 'regular'; bankCode: string; openingBalance: number }
  | { kind: 'savings'; name: string; openingBalance: number }

// Tipe parameter = bentuk yang dikirim client; isinya tetap dicek ulang karena datang dari jaringan.
function assertWallets(input: WalletInput[]): WalletInput[] {
  if (!Array.isArray(input) || !input.some((item) => item?.kind !== 'savings')) throw new Error('Pilih minimal satu rekening')
  const keys = new Set<string>()
  return input.map((item: WalletInput) => {
    if (!Number.isSafeInteger(item.openingBalance) || item.openingBalance < 0) throw new Error('Saldo nggak valid')
    if (item.kind === 'savings') {
      const name = typeof item.name === 'string' ? item.name.trim() : ''
      if (!name || name.length > 40) throw new Error('Nama rekening tabungan nggak valid')
      if (keys.has(`s:${name.toLowerCase()}`)) throw new Error(`Tabungan "${name}" dobel`)
      keys.add(`s:${name.toLowerCase()}`)
      return { kind: 'savings', name, openingBalance: item.openingBalance }
    }
    // Kode divalidasi lagi di RPC terhadap tabel banks.
    if (typeof item.bankCode !== 'string' || !/^[a-z0-9-]+$/.test(item.bankCode)) throw new Error('Bank nggak valid')
    if (keys.has(item.bankCode)) throw new Error('Rekening dobel')
    keys.add(item.bankCode)
    return { kind: 'regular', bankCode: item.bankCode, openingBalance: item.openingBalance }
  })
}

export const saveSetupWallets = createServerFn({ method: 'POST' })
  .validator(assertWallets)
  .handler(async ({ data }) => {
    const { error } = await getSupabaseServerClient().rpc('setup_save_wallets', {
      p_wallets: data.map((w) =>
        w.kind === 'savings'
          ? { kind: 'savings', name: w.name, opening_balance: w.openingBalance }
          : { bank_code: w.bankCode, opening_balance: w.openingBalance },
      ),
    })
    if (error) throw new Error(error.message)
  })

type PaydayInput = { day: number; rule: WeekendRule; salaryWalletId: string }

export const saveSetupPayday = createServerFn({ method: 'POST' })
  .validator((input: Partial<PaydayInput>): PaydayInput => {
    const { day, rule, salaryWalletId } = input
    if (!Number.isInteger(day) || day! < 1 || day! > 31) throw new Error('Tanggal gajian nggak valid')
    if (rule !== 'maju' && rule !== 'mundur' && rule !== 'tetap') throw new Error('Aturan weekend nggak valid')
    if (typeof salaryWalletId !== 'string') throw new Error('Pilih rekening gaji')
    return { day: day!, rule, salaryWalletId }
  })
  .handler(async ({ data }) => {
    const { error } = await getSupabaseServerClient().rpc('setup_save_payday', {
      p_day: data.day,
      p_rule: data.rule,
      p_salary_wallet_id: data.salaryWalletId,
    })
    if (error) throw new Error(error.message)
  })

export const saveSetupBudgets = createServerFn({ method: 'POST' })
  .validator((input: SetupBudgetItem[]): SetupBudgetItem[] => {
    if (!Array.isArray(input)) throw new Error('Data pos nggak valid')
    const names = new Set<string>()
    return input.map((item: Partial<SetupBudgetItem>) => {
      const name = typeof item.name === 'string' ? item.name.trim() : ''
      if (!name) throw new Error('Nama pos kosong')
      if (names.has(name.toLowerCase())) throw new Error(`Pos "${name}" dobel`)
      names.add(name.toLowerCase())
      if (item.kind !== 'fixed' && item.kind !== 'flexible' && item.kind !== 'saving') throw new Error('Jenis pos nggak valid')
      if (!Number.isSafeInteger(item.amount) || item.amount! < 0) throw new Error(`Nominal ${name} nggak valid`)
      return {
        name,
        kind: item.kind,
        amount: item.amount!,
        walletId: typeof item.walletId === 'string' ? item.walletId : null,
        isSystem: item.isSystem === true,
      }
    })
  })
  .handler(async ({ data }) => {
    const { error } = await getSupabaseServerClient().rpc('create_first_cycle', {
      p_budgets: data.map((b) => ({
        name: b.name,
        kind: b.kind,
        amount: b.amount,
        wallet_id: b.walletId,
        is_system: b.isSystem,
      })),
    })
    if (error) throw new Error(error.message)
  })

/** Langkah tanpa data (Shortcut, Back Tap): cuma maju ke langkah berikutnya. Satu baris profiles. */
export const advanceSetupStep = createServerFn({ method: 'POST' })
  .validator((step: SetupStep): SetupStep => {
    if (!SETUP_STEPS.includes(step as SetupStep)) throw new Error('Langkah nggak valid')
    return step as SetupStep
  })
  .handler(async ({ data }) => {
    const supabase = getSupabaseServerClient()
    const { data: claims } = await supabase.auth.getClaims()
    if (!claims) throw new Error('Belum login')
    const { error } = await supabase.from('profiles').update({ setup_step: data }).eq('user_id', claims.claims.sub)
    if (error) throw new Error(error.message)
  })

/** Langkah 6 selesai (atau dilewati). `testSince` = waktu layar tes dibuka. */
export const completeSetup = createServerFn({ method: 'POST' })
  .validator((testSince: string | null): string | null =>
    typeof testSince === 'string' && !Number.isNaN(Date.parse(testSince)) ? testSince : null,
  )
  .handler(async ({ data }) => {
    // Generator types selalu menganggap argumen RPC non-null; fungsi SQL-nya memang menangani null.
    const { error } = await getSupabaseServerClient().rpc('complete_setup', { p_test_since: data as string })
    if (error) throw new Error(error.message)
  })
