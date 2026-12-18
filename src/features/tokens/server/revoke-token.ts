import { createServerFn } from '@tanstack/react-start'
import { getSupabaseAdminClient } from '@/integrations/supabase/admin'
import { requireUserId } from './require-user-id'

type RevokeTokenInput = { id: string }

function validateInput(input: unknown): RevokeTokenInput {
  if (typeof input === 'object' && input !== null && 'id' in input && typeof input.id === 'string') {
    return { id: input.id }
  }
  throw new Error('Token nggak valid')
}

/**
 * Cabut token (PRD bagian 7.3). Filter `id` **dan** `user_id` dari sesi, jadi user nggak bisa
 * mencabut token orang lain walau service role bypass RLS.
 */
export const revokeToken = createServerFn({ method: 'POST' })
  .validator(validateInput)
  .handler(async ({ data }): Promise<void> => {
    const userId = await requireUserId()

    const { error } = await getSupabaseAdminClient()
      .from('connect_tokens')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', data.id)
      .eq('user_id', userId)
      .is('revoked_at', null)
    if (error) throw new Error('Gagal mencabut kode koneksi')
  })
