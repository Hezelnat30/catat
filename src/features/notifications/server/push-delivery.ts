import '@tanstack/react-start/server-only'
import { getSupabaseAdminClient } from '@/integrations/supabase/admin'
import { type PushMessage, sendPush } from '@/integrations/web-push/send'
import type { NotificationKind } from '../types'

export function isNotificationKind(value: string): value is NotificationKind {
  return value === 'payday' || value === 'payday_soon' || value === 'idle'
}

/** Isi notif per jenis (PRD bagian 11). */
export function messageFor(kind: NotificationKind, salaryWalletName: string | null): PushMessage {
  switch (kind) {
    case 'payday':
      return {
        title: 'Udah gajian?',
        body: `Gaji udah masuk ke ${salaryWalletName ?? 'rekening gaji'}? Konfirmasi biar siklus baru jalan.`,
        url: '/budget/salary',
        tag: 'payday',
      }
    case 'payday_soon':
      return {
        title: 'Siklus baru 3 hari lagi',
        body: 'Cek rencana anggaran siklus depan, biar gaji langsung ada pembagiannya.',
        url: '/budget?view=plan',
        tag: 'payday',
      }
    case 'idle':
      return {
        title: 'Udah 3 hari nggak ada catatan',
        body: 'Ada pengeluaran yang kelewat? Catat sekarang biar angkanya tetap akurat.',
        url: '/add',
        tag: 'idle',
      }
  }
}

export type DeliveryResult = { devices: number; sent: number; gone: number; failed: number }

/**
 * Kirim satu notif ke semua HP milik `userId` (dari sesi/cron, bukan input). Langganan yang
 * sudah mati (404/410) dihapus, yang sukses dicatat `last_success_at`. Dipakai cron dan tombol tes.
 */
export async function deliverToUser(userId: string, message: PushMessage): Promise<DeliveryResult> {
  const admin = getSupabaseAdminClient()
  const subs = await admin.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', userId)
  if (subs.error) throw new Error(subs.error.message)

  const results = await Promise.all(subs.data.map(async (sub) => ({ id: sub.id, result: await sendPush(sub, message) })))
  const sentIds = results.filter((r) => r.result === 'sent').map((r) => r.id)
  const goneIds = results.filter((r) => r.result === 'gone').map((r) => r.id)

  if (goneIds.length > 0) await admin.from('push_subscriptions').delete().eq('user_id', userId).in('id', goneIds)
  if (sentIds.length > 0) {
    await admin.from('push_subscriptions').update({ last_success_at: new Date().toISOString() }).eq('user_id', userId).in('id', sentIds)
  }

  return {
    devices: results.length,
    sent: sentIds.length,
    gone: goneIds.length,
    failed: results.filter((r) => r.result === 'failed').length,
  }
}
