import { MutationCache, QueryClient } from '@tanstack/react-query'
import { showToast } from '@/components/ui/toast'

/** Simpan gagal karena sinyal putus: pesan jelas, bukan "Load failed" dari browser. */
function toastIfOffline() {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    showToast({ title: 'Lagi offline', description: 'Belum tersimpan. Coba lagi pas sinyal balik.' })
  }
}

export function getContext() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // Data dianggap segar 30 detik: pindah tab bolak-balik nggak refetch semua query.
        // Setelah simpan/urungkan/hapus tetap langsung segar lewat invalidateMoneyQueries.
        staleTime: 30_000,
        // Balik ke app (mis. habis Back Tap dari app bank) selalu ambil data terbaru,
        // walau belum 30 detik: draft baru harus langsung kelihatan.
        refetchOnWindowFocus: 'always',
      },
      mutations: {
        // Gagal langsung saat offline, bukan diantri lalu terkirim diam-diam belakangan
        // (rawan dobel kalau user coba lagi / app ditutup).
        networkMode: 'always',
      },
    },
    mutationCache: new MutationCache({ onError: toastIfOffline }),
  })

  return {
    queryClient,
  }
}
export default function TanstackQueryProvider() {}
