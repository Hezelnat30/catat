/** Jenis notif (PRD bagian 11). Sama dengan `push_log.kind`. */
export type NotificationKind = 'payday_soon' | 'payday' | 'idle'

export type NotificationPrefs = Record<NotificationKind, boolean>

/**
 * Keadaan notifikasi di HP ini:
 * - `not-installed`: dibuka di browser, izin cuma ditawarkan di app yang terpasang (bagian 11)
 * - `unsupported`: browser/iOS terlalu lama (Web Push iOS butuh 16.4+)
 * - `no-key`: VAPID public key belum di-set (handover)
 * - `default` | `granted` | `denied`: status izin browser
 */
export type PushStatus = 'not-installed' | 'unsupported' | 'no-key' | NotificationPermission
