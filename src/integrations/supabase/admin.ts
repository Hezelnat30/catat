import '@tanstack/react-start/server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

let client: SupabaseClient<Database> | undefined

/**
 * Client Supabase dengan secret key (role service_role): BYPASS RLS. SERVER ONLY.
 *
 * Aturan (PRD §4.2): setiap query wajib mengisi/memfilter `user_id` dari sumber terpercaya
 * (lookup token atau sesi), nggak pernah dari body request.
 */
export function getSupabaseAdminClient(): SupabaseClient<Database> {
  const secretKey = process.env.SUPABASE_SECRET_KEY
  if (!secretKey) throw new Error('SUPABASE_SECRET_KEY belum di-set')

  client ??= createClient<Database>(import.meta.env.VITE_SUPABASE_URL, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  return client
}
