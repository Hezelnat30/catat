/** Koneksi Shortcut yang aktif. Satu per user (PRD bagian 7.3). */
export type ShortcutConnection = {
  hint: string | null
  lastUsedAt: string | null
  createdAt: string
}

/** Hasil buat/ganti kode: token asli cuma dikirim sekali ini, nggak pernah disimpan. */
export type IssuedConnectToken = {
  token: string
  hint: string
}
