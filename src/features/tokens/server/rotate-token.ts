import { createServerFn } from '@tanstack/react-start'
import { getSupabaseAdminClient } from '@/integrations/supabase/admin'
import { sha256Hex } from '@/lib/hash'
import type { ShortcutConnection } from '../types'
import { requireUserId } from './require-user-id'

/** 128-bit acak → `ct_xxxxxxxx-xxxxxxxx-xxxxxxxx-xxxxxxxx` (32 hex, dikelompokkan biar gampang dicek). */
function generateToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `ct_${hex.match(/.{8}/g)?.join('-') ?? hex}`
}

/** "ct_97a8…3ecc": cukup buat mengenali kode, nggak cukup buat menebaknya. */
function toHint(token: string): string {
  return `${token.slice(0, 7)}…${token.slice(-4)}`
}

/**
 * Cabut kode lama (kalau ada) + buat kode baru lewat RPC `rotate_connect_token`, satu transaksi.
 * Yang disimpan cuma hash + petunjuk. Token asli dikembalikan sekali dan nggak di-log.
 */
export async function issueToken(userId: string): Promise<ShortcutConnection> {
  const token = generateToken()
  const hint = toHint(token)

  const { error } = await getSupabaseAdminClient().rpc('rotate_connect_token', {
    p_user_id: userId,
    p_token_hash: await sha256Hex(token),
    p_token_hint: hint,
  })
  if (error) throw new Error('Gagal bikin kode koneksi')

  return { hint, connected: false, token }
}

/** Tombol "Buat kode baru". `user_id` dari sesi, bukan dari client. */
export const rotateToken = createServerFn({ method: 'POST' }).handler(
  async (): Promise<ShortcutConnection> => issueToken(await requireUserId()),
)
