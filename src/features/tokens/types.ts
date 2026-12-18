export type ConnectToken = {
  id: string
  label: string
  lastUsedAt: string | null
  revokedAt: string | null
  createdAt: string
}

/** Hasil buat token: token asli cuma dikirim sekali ini, nggak pernah disimpan. */
export type CreatedConnectToken = {
  id: string
  label: string
  token: string
}
