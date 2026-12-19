import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'

export type CurrentCycle = {
  id: string
  startsOn: string
  endsOn: string
  nominalPayday: string
  isEarly: boolean
}

/**
 * RPC `ensure_current_cycle()` (PRD bagian 6.2): buat siklus hari ini kalau belum ada.
 * POST karena bisa menulis. Logika siklus cuma di database, di sini sekadar memanggil.
 */
export const ensureCurrentCycle = createServerFn({ method: 'POST' }).handler(
  async (): Promise<CurrentCycle | null> => {
    const { data, error } = await getSupabaseServerClient().rpc('ensure_current_cycle')
    if (error) throw new Error(error.message)
    if (!data?.id) return null
    return {
      id: data.id,
      startsOn: data.starts_on,
      endsOn: data.ends_on,
      nominalPayday: data.nominal_payday,
      isEarly: data.is_early,
    }
  },
)
