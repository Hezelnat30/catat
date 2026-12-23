/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_KEY: string
  /** Link iCloud Shortcut "Catat" yang bisa dibagikan (HANDOVER F4). Kosong = panduan manual. */
  readonly VITE_SHORTCUT_URL?: string
  /** Public key VAPID untuk Web Push (HANDOVER F9.2). Kosong = notifikasi belum bisa dinyalakan. */
  readonly VITE_VAPID_PUBLIC_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
