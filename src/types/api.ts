/** Bentuk umum response notifikasi dari endpoint yang dipanggil Shortcut. */
export type ApiResponse<TStatus extends string> = {
  status: TStatus
  title: string
  body: string
}
