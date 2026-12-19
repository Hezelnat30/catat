import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'

/** Cuma baca: Shortcut pernah kirim pakai kode aktif? Lewat view aman, kena RLS. Buat polling. */
export const getConnectionStatus = createServerFn({ method: 'GET' }).handler(async (): Promise<boolean> => {
  const { data, error } = await getSupabaseServerClient()
    .from('connect_tokens_safe')
    .select('last_used_at')
    .is('revoked_at', null)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return Boolean(data?.last_used_at)
})
