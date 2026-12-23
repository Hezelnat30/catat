import '@tanstack/react-start/server-only'

/**
 * Siapa yang boleh menyalakan notifikasi (rilis bertahap). Env `PUSH_ALLOWED_EMAILS`:
 * - kosong / nggak di-set → nggak ada yang boleh (aman secara default)
 * - `*` → semua user
 * - daftar email dipisah koma → cuma email itu
 * Cron cuma mengirim ke user yang punya langganan, jadi membatasi pendaftaran = membatasi cron.
 */
export function isPushAllowed(email: string | null | undefined): boolean {
  const raw = process.env.PUSH_ALLOWED_EMAILS?.trim()
  if (!raw) return false
  if (raw === '*') return true
  if (!email) return false
  const allowed = raw.split(',').map((item) => item.trim().toLowerCase())
  return allowed.includes(email.toLowerCase())
}
