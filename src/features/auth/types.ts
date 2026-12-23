export type SessionUser = {
  id: string
  email: string | null
  displayName: string | null
  /** Foto profil dari provider OAuth (Google), kalau ada. */
  avatarUrl: string | null
  setupStep: string | null
  setupCompletedAt: string | null
  /** Boleh menyalakan notifikasi (rilis bertahap, env `PUSH_ALLOWED_EMAILS`). */
  canUsePush: boolean
}
