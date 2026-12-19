import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'

export type SetupTestStatus = {
  connected: boolean
  /** Capture pertama sejak layar tes dibuka. */
  capture: { receivedAt: string; preview: string } | null
}

/** Dipolling layar tes: Shortcut pernah terhubung + ada capture baru sejak `since`. */
export const getSetupTestStatus = createServerFn({ method: 'GET' })
  .validator((since: string): string => {
    if (typeof since !== 'string' || Number.isNaN(Date.parse(since))) throw new Error('Waktu nggak valid')
    return since
  })
  .handler(async ({ data: since }): Promise<SetupTestStatus> => {
    const supabase = getSupabaseServerClient()
    const [token, draft] = await Promise.all([
      supabase.from('connect_tokens_safe').select('last_used_at').is('revoked_at', null).maybeSingle(),
      supabase
        .from('drafts')
        .select('received_at, raw_text')
        .gte('received_at', since)
        .order('received_at')
        .limit(1)
        .maybeSingle(),
    ])
    if (token.error) throw new Error(token.error.message)
    if (draft.error) throw new Error(draft.error.message)

    const preview = draft.data?.raw_text?.replace(/\s+/g, ' ').trim().slice(0, 32) ?? ''
    return {
      connected: Boolean(token.data?.last_used_at),
      capture: draft.data?.received_at ? { receivedAt: draft.data.received_at, preview } : null,
    }
  })
