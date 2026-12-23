import { useCanGoBack, useRouter } from '@tanstack/react-router'

/**
 * Kembali ke halaman sebelumnya di riwayat (Beranda, Pengaturan → Rekening, dst.). Kalau halaman
 * dibuka langsung tanpa riwayat di app (link, PWA baru dibuka), jalankan `fallback`.
 */
export function useGoBack(fallback: () => void) {
  const router = useRouter()
  const canGoBack = useCanGoBack()
  return () => (canGoBack ? router.history.back() : fallback())
}
