import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import type { ConnectToken } from '../types'

/** Daftar token milik user. Lewat view `connect_tokens_safe` + sesi user, jadi kena RLS. */
export const listTokens = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ConnectToken[]> => {
    const { data, error } = await getSupabaseServerClient()
      .from('connect_tokens_safe')
      .select('id, label, last_used_at, revoked_at, created_at')
      .order('created_at', { ascending: false })
    if (error) throw new Error(error.message)

    return data.flatMap((row) =>
      row.id && row.label && row.created_at
        ? [
            {
              id: row.id,
              label: row.label,
              lastUsedAt: row.last_used_at,
              revokedAt: row.revoked_at,
              createdAt: row.created_at,
            },
          ]
        : [],
    )
  },
)
