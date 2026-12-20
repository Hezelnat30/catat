import { getSupabaseAdminClient } from '@/integrations/supabase/admin'
import { sha256Hex } from '@/lib/hash'
import type { ApiResponse } from '@/types/api'
import '@tanstack/react-start/server-only'

type ConnectResponseBody = ApiResponse<'connected' | 'error'>

function reply(httpStatus: number, body: ConnectResponseBody): Response {
  return Response.json(body, { status: httpStatus })
}

/**
 * POST /api/connect: dipanggil Shortcut tepat setelah menyimpan kode dari tombol "Hubungkan".
 * Memastikan kode valid dan menandai `last_used_at`, jadi status di app langsung "Terhubung".
 * `user_id` dari lookup token. Token nggak di-log.
 */
export async function handleConnect(request: Request): Promise<Response> {
  const token = /^Bearer\s+(\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
  const invalid = () =>
    reply(401, {
      status: 'error',
      title: 'Kode koneksi nggak valid',
      body: 'Buka Catat, lalu tap Hubungkan lagi.',
    })
  if (!token) return invalid()

  try {
    const supabase = getSupabaseAdminClient()
    const { data, error } = await supabase
      .from('connect_tokens')
      .update({ last_used_at: new Date().toISOString() })
      .eq('token_hash', await sha256Hex(token))
      .is('revoked_at', null)
      .select('user_id')
      .maybeSingle()
    if (error) throw error
    console.info(JSON.stringify({ route: 'connect', userId: data?.user_id ?? null, status: data ? 'ok' : 'unauthorized' }))
    if (!data) return invalid()

    return reply(200, {
      status: 'connected',
      title: 'Catat terhubung',
      body: 'Sekarang tinggal Back Tap di halaman struk.',
    })
  } catch {
    return reply(500, { status: 'error', title: 'Catat gagal terhubung', body: 'Coba tap Hubungkan lagi.' })
  }
}
