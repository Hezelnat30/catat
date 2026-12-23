import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import { isPushAllowed } from '@/integrations/web-push/access'
import type { NotificationPrefs } from '../types'

/** Toggle notif milik user yang login (RLS: cuma baris profilnya sendiri). */
export const getNotificationPrefs = createServerFn({ method: 'GET' }).handler(async (): Promise<NotificationPrefs> => {
  const supabase = getSupabaseServerClient()
  const { data, error } = await supabase.from('profiles').select('notify_payday_soon, notify_payday, notify_idle').single()
  if (error) throw new Error(error.message)
  return { payday_soon: data.notify_payday_soon, payday: data.notify_payday, idle: data.notify_idle }
})

function assertPrefs(value: unknown): NotificationPrefs {
  const input = value as Partial<Record<keyof NotificationPrefs, unknown>> | null
  if (
    !input ||
    typeof input.payday_soon !== 'boolean' ||
    typeof input.payday !== 'boolean' ||
    typeof input.idle !== 'boolean'
  ) {
    throw new Error('Pengaturan notifikasi nggak valid')
  }
  return { payday_soon: input.payday_soon, payday: input.payday, idle: input.idle }
}

export const updateNotificationPrefs = createServerFn({ method: 'POST' })
  .validator(assertPrefs)
  .handler(async ({ data }) => {
    const supabase = getSupabaseServerClient()
    const { data: claims } = await supabase.auth.getClaims()
    const userId = claims?.claims.sub
    if (!userId) throw new Error('Sesi habis, masuk lagi ya')
    const { error } = await supabase
      .from('profiles')
      .update({ notify_payday_soon: data.payday_soon, notify_payday: data.payday, notify_idle: data.idle })
      .eq('user_id', userId)
    if (error) throw new Error(error.message)
  })

// Server cron mengirim POST ke endpoint ini, jadi cuma layanan push resmi yang diterima
// (bukan URL sembarang dari body request).
const PUSH_HOSTS = ['web.push.apple.com', 'fcm.googleapis.com', 'updates.push.services.mozilla.com']
const PUSH_HOST_SUFFIXES = ['.notify.windows.com', '.push.apple.com']

type SubscriptionInput = { endpoint: string; p256dh: string; auth: string }

function assertSubscription(value: unknown): SubscriptionInput {
  const input = value as Partial<Record<keyof SubscriptionInput, unknown>> | null
  const endpoint = typeof input?.endpoint === 'string' ? input.endpoint : ''
  let host = ''
  try {
    const url = new URL(endpoint)
    if (url.protocol === 'https:') host = url.hostname
  } catch {
    host = ''
  }
  const trusted = PUSH_HOSTS.includes(host) || PUSH_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))
  if (
    !trusted ||
    endpoint.length > 1000 ||
    typeof input?.p256dh !== 'string' ||
    typeof input.auth !== 'string' ||
    input.p256dh.length > 200 ||
    input.auth.length > 100
  ) {
    throw new Error('Langganan notifikasi nggak valid')
  }
  return { endpoint, p256dh: input.p256dh, auth: input.auth }
}

/** Simpan langganan push HP ini untuk user yang login (`user_id` dari sesi, di RPC). */
export const savePushSubscription = createServerFn({ method: 'POST' })
  .validator(assertSubscription)
  .handler(async ({ data }) => {
    const supabase = getSupabaseServerClient()
    const { data: claims } = await supabase.auth.getClaims()
    if (!isPushAllowed(claims?.claims.email)) throw new Error('Notifikasi belum dibuka untuk akun ini.')
    const { error } = await supabase.rpc('save_push_subscription', {
      p_endpoint: data.endpoint,
      p_p256dh: data.p256dh,
      p_auth: data.auth,
      p_user_agent: getRequestHeader('user-agent') ?? '',
    })
    if (error) throw new Error(error.message === 'invalid_subscription' ? 'Langganan notifikasi nggak valid' : error.message)
  })
