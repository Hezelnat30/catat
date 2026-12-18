import { createServerFn } from '@tanstack/react-start'
import { TOKEN_LABEL_MAX_LENGTH } from '@/constants/app'
import { getSupabaseAdminClient } from '@/integrations/supabase/admin'
import { sha256Hex } from '@/lib/hash'
import type { CreatedConnectToken } from '../types'
import { requireUserId } from './require-user-id'

type CreateTokenInput = { label: string }

function validateInput(input: unknown): CreateTokenInput {
  const label =
    typeof input === 'object' && input !== null && 'label' in input && typeof input.label === 'string'
      ? input.label.trim()
      : ''
  if (!label || label.length > TOKEN_LABEL_MAX_LENGTH) {
    throw new Error(`Nama perangkat wajib, maksimal ${TOKEN_LABEL_MAX_LENGTH} karakter`)
  }
  return { label }
}

/** 128-bit acak → `ct_xxxxxxxx-xxxxxxxx-xxxxxxxx-xxxxxxxx` (32 hex, dikelompokkan biar gampang dicek). */
function generateToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `ct_${hex.match(/.{8}/g)?.join('-') ?? hex}`
}

/**
 * Buat token koneksi Shortcut (PRD bagian 7.3). `authenticated` nggak punya insert di
 * `connect_tokens`, jadi insert lewat service role dengan `user_id` dari sesi.
 * Yang disimpan cuma hash-nya; token asli dikembalikan sekali dan nggak di-log.
 */
export const createToken = createServerFn({ method: 'POST' })
  .validator(validateInput)
  .handler(async ({ data }): Promise<CreatedConnectToken> => {
    const userId = await requireUserId()
    const token = generateToken()

    const { data: row, error } = await getSupabaseAdminClient()
      .from('connect_tokens')
      .insert({ user_id: userId, label: data.label, token_hash: await sha256Hex(token) })
      .select('id, label')
      .single()
    if (error) throw new Error('Gagal bikin kode koneksi')

    return { id: row.id, label: row.label, token }
  })
