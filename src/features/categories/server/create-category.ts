import { createServerFn } from '@tanstack/react-start'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import { cleanText } from '@/lib/validate'

/** "+ Buat pos baru" dari sheet Pilih pos: pos fleksibel tanpa anggaran (diatur di Anggaran). */
export const createCategory = createServerFn({ method: 'POST' })
  .validator((name: string): string => {
    const clean = cleanText(name, 40)
    if (!clean) throw new Error('Nama pos kosong')
    return clean
  })
  .handler(async ({ data: name }): Promise<string> => {
    const supabase = getSupabaseServerClient()
    const { data: user } = await supabase.auth.getUser()
    if (!user.user) throw new Error('Belum login')
    const { data: existing } = await supabase
      .from('categories')
      .select('id')
      .ilike('name', name.replace(/[%_\\]/g, '\\$&'))
      .is('archived_at', null)
      .maybeSingle()
    if (existing) return existing.id
    const { data, error } = await supabase
      .from('categories')
      .insert({ user_id: user.user.id, name, kind: 'flexible', sort: 999 })
      .select('id')
      .single()
    if (error) throw new Error(error.message)
    return data.id
  })
