import '@tanstack/react-start/server-only'
import { getSupabaseServerClient } from '@/integrations/supabase/server'

function redirectTo(location: string, headers: Headers): Response {
  headers.set('Location', location)
  return new Response(null, { status: 303, headers })
}

/**
 * Tukar `?code=` dari Google/Supabase jadi sesi (PKCE), simpan di cookie, lalu redirect.
 * Cookie ditulis ke `headers` response ini secara eksplisit supaya pasti ikut terkirim.
 */
export async function handleAuthCallback(request: Request): Promise<Response> {
  const headers = new Headers()
  const code = new URL(request.url).searchParams.get('code')
  if (!code) return redirectTo('/sign-in?error=auth', headers)

  const supabase = getSupabaseServerClient(headers)
  const { error } = await supabase.auth.exchangeCodeForSession(code)
  if (error) return redirectTo('/sign-in?error=auth', headers)

  return redirectTo('/', headers)
}
