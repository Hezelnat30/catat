import '@tanstack/react-start/server-only'
import webpush from 'web-push'

export type PushMessage = {
  title: string
  body: string
  /** Path di app yang dibuka saat notif di-tap. */
  url: string
  /** Notif dengan tag sama menggantikan yang lama (nggak numpuk). */
  tag: string
}

export type PushTarget = { endpoint: string; p256dh: string; auth: string }

/** `gone` = subscription sudah nggak berlaku (izin dicabut / app dihapus) → hapus barisnya. */
export type PushResult = 'sent' | 'gone' | 'failed'

let configured = false

function configure() {
  if (configured) return
  const publicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY
  const subject = process.env.VAPID_SUBJECT
  if (!publicKey || !privateKey || !subject) throw new Error('VAPID belum di-set')
  webpush.setVapidDetails(subject, publicKey, privateKey)
  configured = true
}

/**
 * Kirim satu notif ke satu HP lewat layanan push vendor (Apple/Google). Isi dienkripsi pakai
 * kunci dari browser (`p256dh`, `auth`), jadi vendor nggak bisa membacanya. SERVER ONLY.
 */
export async function sendPush(target: PushTarget, message: PushMessage): Promise<PushResult> {
  configure()
  try {
    await webpush.sendNotification(
      { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
      JSON.stringify(message),
      // Notif pengingat basi kalau telat sehari; urgency normal cukup.
      { TTL: 60 * 60 * 12, urgency: 'normal' },
    )
    return 'sent'
  } catch (error) {
    const status = error instanceof webpush.WebPushError ? error.statusCode : 0
    return status === 404 || status === 410 ? 'gone' : 'failed'
  }
}
