import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import type { MasterOption, MasterType } from '../types'

const MASTER_TYPES: MasterType[] = ['bank']

/** Pintu tunggal master data (view `master_options`), urut `sort`. */
export const getMasterData = createServerFn({ method: 'GET' })
  .validator((type: MasterType): MasterType => {
    if (!MASTER_TYPES.includes(type)) throw new Error('Jenis master data nggak dikenal')
    return type
  })
  .handler(async ({ data: type }): Promise<MasterOption[]> => {
    const { data, error } = await getSupabaseServerClient()
      .from('master_options')
      .select('code, name')
      .eq('type', type)
      .order('sort')
    if (error) throw new Error(error.message)
    return data.flatMap((row) => (row.code && row.name ? [{ code: row.code, name: row.name }] : []))
  })
