import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

let client: SupabaseClient<Database> | undefined

/** Client Supabase di browser: publishable key + sesi user dari cookie. Singleton per tab. */
export function getSupabaseBrowserClient(): SupabaseClient<Database> {
  client ??= createBrowserClient<Database>(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_KEY,
  )
  return client
}
