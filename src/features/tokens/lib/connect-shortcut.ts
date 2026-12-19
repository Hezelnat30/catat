import { SHORTCUT_NAME } from '@/constants/app'
import { rotateToken } from '../server/rotate-token'

/** Link iCloud Shortcut yang bisa dibagikan (HANDOVER). Kosong = belum tersedia. */
export const SHORTCUT_INSTALL_URL = import.meta.env.VITE_SHORTCUT_URL

/**
 * Kirim kode koneksi ke Shortcut tanpa ditampilkan ke user: jalankan Shortcut lewat
 * `shortcuts://run-shortcut` dengan kode sebagai input. Shortcut menyimpannya ke file
 * `catat-kode.txt` lalu menampilkan notif "Catat terhubung".
 *
 * Kode utuh cuma ada tepat setelah dibuat, jadi kalau `freshToken` kosong dibuat kode baru
 * (kode lama otomatis dicabut, dan Shortcut langsung dapat yang baru).
 */
export async function connectShortcut(freshToken: string | null): Promise<void> {
  const token = freshToken ?? (await rotateToken()).token
  if (!token) throw new Error('Gagal bikin kode koneksi')
  const params = new URLSearchParams({ name: SHORTCUT_NAME, input: 'text', text: token })
  window.location.href = `shortcuts://run-shortcut?${params.toString()}`
}
