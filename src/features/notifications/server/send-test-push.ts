import { createServerFn } from '@tanstack/react-start'
import { getSupabaseAdminClient } from '@/integrations/supabase/admin'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import { isPushAllowed } from '@/integrations/web-push/access'
import type { NotificationKind } from '../types'
import { deliverToUser, isNotificationKind, messageFor } from './push-delivery'

const COOLDOWN_MS = 60_000
/** Jeda sebelum kirim: waktu buat keluar ke Home Screen, supaya notif dites saat app nggak dibuka. */
const DELAY_MS = 10_000

export type TestPushResult = { devices: number; sent: number; plannedKind: NotificationKind | null }

/**
 * Tombol "Tes notifikasi" (Pengaturan → Notifikasi): jalur yang sama dengan cron harian, tapi
 * CUMA untuk user yang login (`user_id` dari sesi). Kalau hari ini ada pengingat yang jatuh
 * tempo, isinya yang dikirim (diberi label [Tes]); kalau nggak, notif tes biasa. Nggak menulis
 * `push_log`, jadi pengingat asli tetap terkirim. Maks sekali per menit.
 *
 * Server menunggu 10 detik dulu (bukan timer di HP: iOS membekukan app yang ditinggal).
 */
export const sendTestPush = createServerFn({ method: 'POST' }).handler(async (): Promise<TestPushResult> => {
  const supabase = getSupabaseServerClient()
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims.sub
  if (!userId) throw new Error('Sesi habis, masuk lagi ya')
  if (!isPushAllowed(claims.claims.email)) throw new Error('Notifikasi belum dibuka untuk akun ini.')

  const admin = getSupabaseAdminClient()
  const subs = await admin.from('push_subscriptions').select('last_success_at').eq('user_id', userId)
  if (subs.error) throw new Error(subs.error.message)
  if (subs.data.length === 0) throw new Error('Belum ada HP yang terdaftar. Nyalakan notifikasi dulu.')
  const lastSent = Math.max(0, ...subs.data.map((s) => (s.last_success_at ? Date.parse(s.last_success_at) : 0)))
  if (Date.now() - lastSent < COOLDOWN_MS) throw new Error('Tunggu sebentar, coba lagi semenit lagi.')

  // Rencana cron hari ini, cuma baris milik user ini.
  const plan = await admin.rpc('daily_push_plan')
  if (plan.error) throw new Error(plan.error.message)
  const mine = plan.data.find((row) => row.user_id === userId)
  const plannedKind = mine && isNotificationKind(mine.kind) ? mine.kind : null

  const message = plannedKind
    ? (() => {
        const real = messageFor(plannedKind, mine?.salary_wallet_name ?? null)
        return { ...real, title: `[Tes] ${real.title}`, tag: 'test' }
      })()
    : {
        title: 'Notifikasi Catat jalan',
        body: 'Hari ini belum ada pengingat yang jatuh tempo. Yang asli datang sekitar jam 8 pagi.',
        url: '/settings/notifications',
        tag: 'test',
      }

  await new Promise((resolve) => setTimeout(resolve, DELAY_MS))
  const result = await deliverToUser(userId, message)
  if (result.sent === 0) throw new Error('Notif gagal dikirim ke HP ini. Coba "Daftarkan ulang HP ini".')
  return { devices: result.devices, sent: result.sent, plannedKind }
})
