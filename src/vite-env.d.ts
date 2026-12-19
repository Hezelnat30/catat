/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_KEY: string
  /** Link iCloud Shortcut "Catat" yang bisa dibagikan (HANDOVER F4). Kosong = panduan manual. */
  readonly VITE_SHORTCUT_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
