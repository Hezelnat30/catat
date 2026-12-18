import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import type { ShortcutConnection } from '../types'

/** Koneksi aktif user, atau `null`. Lewat view `connect_tokens_safe` + sesi user (kena RLS). */
export const getConnection = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ShortcutConnection | null> => {
    const { data, error } = await getSupabaseServerClient()
      .from('connect_tokens_safe')
      .select('token_hint, last_used_at, created_at')
      .is('revoked_at', null)
      .maybeSingle()
    if (error) throw new Error(error.message)
    if (!data?.created_at) return null

    return { hint: data.token_hint, lastUsedAt: data.last_used_at, createdAt: data.created_at }
  },
)
