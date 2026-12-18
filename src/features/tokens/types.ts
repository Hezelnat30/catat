/**
 * Koneksi Shortcut, satu per user (PRD bagian 7.3). `token` cuma terisi sekali, tepat setelah
 * kode dibuat/diganti; selebihnya `null` dan UI cuma menampilkan `hint` (kode di-mask).
 */
export type ShortcutConnection = {
  hint: string
  connected: boolean
  token: string | null
}
