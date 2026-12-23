import { useSyncExternalStore } from 'react'
import { isStandalone } from '@/hooks/use-install-platform'
import { savePushSubscription } from '../server/notification-settings'
import type { PushStatus } from '../types'

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY

// Status izin nggak punya event perubahan yang andal di Safari: setelah minta izin, panggil
// `refreshPushStatus()` supaya komponen yang membaca `usePushStatus()` ikut ter-update.
const listeners = new Set<() => void>()
let version = 0

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function refreshPushStatus() {
  version += 1
  for (const listener of listeners) listener()
}

function readStatus(): PushStatus {
  if (!isStandalone()) return 'not-installed'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported'
  if (!VAPID_PUBLIC_KEY) return 'no-key'
  return Notification.permission
}

let cached: { version: number; status: PushStatus } | null = null

function getSnapshot(): PushStatus {
  if (cached?.version !== version) cached = { version, status: readStatus() }
  return cached.status
}

/** `null` saat SSR/hydrate (belum tahu). */
export function usePushStatus(): PushStatus | null {
  return useSyncExternalStore(subscribe, getSnapshot, () => null)
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = (value + '='.repeat((4 - (value.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const bytes = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes
}

/**
 * Minta izin notifikasi. Panggil LANGSUNG di handler tap (sinkron, sebelum `await` apa pun):
 * iOS menolak `requestPermission()` yang nggak berasal dari gesture user.
 */
export function requestPushPermission(): Promise<NotificationPermission> {
  return Notification.requestPermission()
}

/** Tunggu hasil izin, lalu daftarkan HP ini ke server. */
export async function enablePush(permissionRequest: Promise<NotificationPermission>): Promise<void> {
  const permission = await permissionRequest
  refreshPushStatus()
  if (permission === 'denied') {
    throw new Error('Izin notifikasi ditolak. Nyalakan lagi di Pengaturan HP → Notifikasi → Catat.')
  }
  if (permission !== 'granted' || !VAPID_PUBLIC_KEY) throw new Error('Izin notifikasi belum diberikan.')

  const registration = await navigator.serviceWorker.ready
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(VAPID_PUBLIC_KEY) }))
  const { endpoint, keys } = subscription.toJSON()
  if (!endpoint || !keys?.p256dh || !keys.auth) throw new Error('HP ini belum bisa menerima notifikasi.')
  await savePushSubscription({ data: { endpoint, p256dh: keys.p256dh, auth: keys.auth } })
}
