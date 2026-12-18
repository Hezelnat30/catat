import '@tanstack/react-start/server-only'
import { getSupabaseServerClient } from '@/integrations/supabase/server'

/** `user_id` dari sesi cookie (JWT diverifikasi `getClaims`). Lempar error kalau belum login. */
export async function requireUserId(): Promise<string> {
  const { data, error } = await getSupabaseServerClient().auth.getClaims()
  if (error || !data) throw new Error('Belum login')
  return data.claims.sub
}
