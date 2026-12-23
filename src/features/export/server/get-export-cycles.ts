import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'

export type ExportCycle = { id: string; startsOn: string; endsOn: string }

/** Semua siklus milik user (RLS), terbaru dulu. */
export const getExportCycles = createServerFn({ method: 'GET' }).handler(async (): Promise<ExportCycle[]> => {
  const { data, error } = await getSupabaseServerClient()
    .from('cycles')
    .select('id, starts_on, ends_on')
    .order('starts_on', { ascending: false })
  if (error) throw new Error(error.message)
  return data.map((c) => ({ id: c.id, startsOn: c.starts_on, endsOn: c.ends_on }))
})
