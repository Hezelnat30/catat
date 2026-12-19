/** Jenis master data yang ada di view `master_options`. Tambah jenis = tabel baru + 1 baris di view. */
export type MasterType = 'bank'

/** Bentuk seragam semua master data: `code` dikirim sebagai payload, `name` jadi label. */
export type MasterOption = { code: string; name: string }
