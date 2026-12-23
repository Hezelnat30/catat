import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import { isPushAllowed } from '@/integrations/web-push/access'
import type { SessionUser } from '../types'

/** Google mengisi `avatar_url` dan `picture` di user_metadata. Selain https diabaikan. */
function readAvatarUrl(metadata: Record<string, unknown> | undefined): string | null {
  const value = metadata?.avatar_url ?? metadata?.picture
  return typeof value === 'string' && value.startsWith('https://') ? value : null
}

/**
 * Baca sesi dari cookie + status setup dari `profiles`.
 * `getClaims()` memverifikasi JWT (bukan sekadar membaca cookie), jadi aman dipakai buat guard.
 */
export const getSessionUser = createServerFn({ method: 'GET' }).handler(
  async (): Promise<SessionUser | null> => {
    const supabase = getSupabaseServerClient()

    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims()
    if (claimsError || !claimsData) return null

    const { sub: id, email, user_metadata: userMetadata } = claimsData.claims

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('display_name, setup_step, setup_completed_at')
      .eq('user_id', id)
      .maybeSingle()
    if (profileError) throw new Error(profileError.message)

    return {
      id,
      email: typeof email === 'string' ? email : null,
      displayName: profile?.display_name ?? null,
      avatarUrl: readAvatarUrl(userMetadata),
      setupStep: profile?.setup_step ?? null,
      setupCompletedAt: profile?.setup_completed_at ?? null,
      canUsePush: isPushAllowed(typeof email === 'string' ? email : null),
    }
  },
)
