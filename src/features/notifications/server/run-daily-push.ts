import '@tanstack/react-start/server-only'
import { getSupabaseAdminClient } from '@/integrations/supabase/admin'
import { toJakartaDate } from '@/lib/date'
import { deliverToUser, isNotificationKind, messageFor } from './push-delivery'

export type DailyPushSummary = { cycles: number; cycleErrors: number; planned: number; sent: number; gone: number; failed: number }

/**
 * Job harian (PRD bagian 7.2), dipanggil Vercel Cron sekali sehari. SERVER ONLY, service role.
 * 1. `ensure_cycle_for` tiap user yang selesai setup (cadangan kalau app nggak dibuka).
 * 2. `daily_push_plan` → paling banyak satu notif per user (aturan di SQL).
 * 3. Kirim ke semua HP user itu. Baris `push_log` ditulis kalau minimal satu HP terkirim,
 *    jadi cron yang jalan dua kali di hari yang sama nggak mengirim ulang.
 * Tulisan di sini catatan pembukuan independen per baris (log, bersih-bersih subscription),
 * bukan transaksi uang, jadi nggak perlu satu RPC.
 */
export async function runDailyPush(): Promise<DailyPushSummary> {
  const admin = getSupabaseAdminClient()
  const today = toJakartaDate()
  const summary: DailyPushSummary = { cycles: 0, cycleErrors: 0, planned: 0, sent: 0, gone: 0, failed: 0 }

  const users = await admin.from('profiles').select('user_id').not('setup_completed_at', 'is', null)
  if (users.error) throw new Error(users.error.message)
  for (const { user_id } of users.data) {
    const { error } = await admin.rpc('ensure_cycle_for', { p_user_id: user_id })
    if (error) summary.cycleErrors += 1
    else summary.cycles += 1
  }

  const plan = await admin.rpc('daily_push_plan')
  if (plan.error) throw new Error(plan.error.message)

  for (const item of plan.data) {
    if (!isNotificationKind(item.kind)) continue
    summary.planned += 1
    try {
      const result = await deliverToUser(item.user_id, messageFor(item.kind, item.salary_wallet_name))
      summary.gone += result.gone
      summary.failed += result.failed
      if (result.sent === 0) continue
      summary.sent += 1
      await admin
        .from('push_log')
        .upsert({ user_id: item.user_id, kind: item.kind, sent_on: today }, { ignoreDuplicates: true })
    } catch {
      summary.failed += 1
    }
  }

  return summary
}
