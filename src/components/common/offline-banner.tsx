import { icons } from '@/constants/icons'
import { useOnline } from '@/hooks/use-online'

const OfflineIcon = icons.offline

/**
 * Muncul saat sinyal putus di tengah pemakaian. Angka yang tampil tetap dari terakhir online;
 * yang belum pernah dibuka nunggu sinyal balik. Nyimpan langsung gagal (nggak diantri), jadi
 * nggak ada transaksi yang diam-diam terkirim belakangan.
 */
export function OfflineBanner() {
  const online = useOnline()
  if (online) return null

  return (
    <div
      role="status"
      className="sticky top-[env(safe-area-inset-top)] z-30 -mx-4 flex items-center gap-2.5 bg-foreground px-4 py-2.5 text-sm text-background"
    >
      <OfflineIcon size={18} aria-hidden className="shrink-0" />
      <span>Lagi offline. Angka dari terakhir online, belum bisa nyimpan.</span>
    </div>
  )
}
