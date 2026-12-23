import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'

export type SetupTestStatus = {
  connected: boolean
  /** Capture pertama sejak layar tes dibuka. */
  capture: { receivedAt: string } | null
}

/** Dipolling layar tes: Shortcut pernah terhubung + ada capture baru sejak `since`. */
export const getSetupTestStatus = createServerFn({ method: 'GET' })
  .validator((since: string): string => {
    if (typeof since !== 'string' || Number.isNaN(Date.parse(since))) throw new Error('Waktu nggak valid')
    return since
  })
  .handler(async ({ data: since }): Promise<SetupTestStatus> => {
    const supabase = getSupabaseServerClient()
    const { data: token, error } = await supabase
      .from('connect_tokens_safe')
      .select('last_used_at')
      .is('revoked_at', null)
      .maybeSingle()
    if (error) throw new Error(error.message)

    const receivedAt = token?.last_used_at
    return {
      connected: Boolean(receivedAt),
      capture: receivedAt && Date.parse(receivedAt) >= Date.parse(since) ? { receivedAt } : null,
    }
  })
