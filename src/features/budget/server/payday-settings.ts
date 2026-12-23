import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import type { WeekendRule } from '@/lib/cycle'
import { toJakartaDate } from '@/lib/date'
import { assertId } from '@/lib/validate'
import type { PaydaySettingsData } from '../types'

function toWeekendRule(value: string | null | undefined): WeekendRule {
  return value === 'mundur' || value === 'tetap' ? value : 'maju'
}

/** Pengaturan gajian sekarang + siklus berjalan + override manual yang masih akan datang. */
export const getPaydaySettings = createServerFn({ method: 'GET' })
  .validator((cycleId: string) => assertId(cycleId, 'Siklus'))
  .handler(async ({ data: cycleId }): Promise<PaydaySettingsData> => {
    const supabase = getSupabaseServerClient()
    const today = toJakartaDate()
    const [profile, wallets, cycle, overrides] = await Promise.all([
      supabase.from('profiles').select('payday_day, payday_weekend_rule, salary_wallet_id').single(),
      supabase.from('wallets').select('id, name').is('archived_at', null).eq('kind', 'regular').order('sort'),
      supabase.from('cycles').select('starts_on, ends_on').eq('id', cycleId).single(),
      supabase.from('payday_overrides').select('pay_date').gte('pay_date', today).order('pay_date').limit(1),
    ])
    if (profile.error) throw new Error(profile.error.message)
    if (wallets.error) throw new Error(wallets.error.message)
    if (cycle.error) throw new Error(cycle.error.message)
    if (overrides.error) throw new Error(overrides.error.message)

    return {
      today,
      day: profile.data.payday_day ?? 25,
      rule: toWeekendRule(profile.data.payday_weekend_rule),
      salaryWalletId: profile.data.salary_wallet_id ?? wallets.data[0]?.id ?? '',
      wallets: wallets.data,
      cycle: { startsOn: cycle.data.starts_on, endsOn: cycle.data.ends_on },
      overrideDate: overrides.data[0]?.pay_date ?? null,
    }
  })

type Input = { day: number; rule: WeekendRule; salaryWalletId: string }

/**
 * RPC `update_payday_settings`: awal siklus berjalan tetap, akhirnya pindah ke gajian berikutnya
 * menurut aturan baru. Return akhir siklus berjalan yang baru.
 */
export const updatePaydaySettings = createServerFn({ method: 'POST' })
  .validator((input: Input): Input => {
    if (!Number.isInteger(input?.day) || input.day < 1 || input.day > 31) throw new Error('Tanggal gajian nggak valid')
    if (input.rule !== 'maju' && input.rule !== 'mundur' && input.rule !== 'tetap') throw new Error('Aturan weekend nggak valid')
    return { day: input.day, rule: input.rule, salaryWalletId: assertId(input.salaryWalletId, 'Rekening gaji') }
  })
  .handler(async ({ data }): Promise<string | null> => {
    const { data: endsOn, error } = await getSupabaseServerClient().rpc('update_payday_settings', {
      p_day: data.day,
      p_rule: data.rule,
      p_salary_wallet_id: data.salaryWalletId,
    })
    if (error) throw new Error(error.message)
    return endsOn
  })
