import '@tanstack/react-start/server-only'
import { createServerClient, serializeCookieHeader } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getCookies, setCookie } from '@tanstack/react-start/server'
import type { Database } from './database.types'

/**
 * Client Supabase di server dengan sesi user dari cookie request.
 *
 * - Di server function / loader: cookie baru (refresh token) ditulis lewat `setCookie`.
 * - Di server route yang mengembalikan `Response` sendiri (mis. /auth/callback), oper
 *   `responseHeaders` supaya `Set-Cookie` pasti ikut di response itu.
 */
export function getSupabaseServerClient(responseHeaders?: Headers): SupabaseClient<Database> {
  return createServerClient<Database>(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_KEY,
    {
      cookies: {
        getAll() {
          return Object.entries(getCookies()).map(([name, value]) => ({ name, value: value ?? '' }))
        },
        setAll(cookiesToSet) {
          for (const { name, value, options } of cookiesToSet) {
            if (responseHeaders) {
              responseHeaders.append('Set-Cookie', serializeCookieHeader(name, value, options))
            } else {
              setCookie(name, value, options)
            }
          }
        },
      },
    },
  )
}
