import { createServerFn } from '@tanstack/react-start'
import { getSupabaseAdminClient } from '@/integrations/supabase/admin'
import type { ShortcutConnection } from '../types'
import { requireUserId } from './require-user-id'
import { issueToken } from './rotate-token'

/**
 * Ambil koneksi aktif user. Kalau belum ada, langsung buatkan kode (user nggak pernah lihat
 * kondisi "belum punya kode"); cuma di kasus itu `token` utuh ikut dikembalikan.
 *
 * POST karena bisa menulis. Dipanggil dari loader halaman Shortcut, yang link-nya
 * `preload={false}` supaya kode nggak dibuat diam-diam waktu preload lalu hilang.
 */
export const ensureConnection = createServerFn({ method: 'POST' }).handler(
  async (): Promise<ShortcutConnection> => {
    const userId = await requireUserId()

    const { data, error } = await getSupabaseAdminClient()
      .from('connect_tokens')
      .select('token_hint, last_used_at')
      .eq('user_id', userId)
      .is('revoked_at', null)
      .maybeSingle()
    if (error) throw new Error(error.message)

    if (data?.token_hint) {
      return { hint: data.token_hint, connected: data.last_used_at !== null, token: null }
    }
    return issueToken(userId)
  },
)
