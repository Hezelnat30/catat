import { Link } from '@tanstack/react-router'
import { icons } from '@/constants/icons'

const AddIcon = icons.add

/** Tombol Tambah manual di Beranda & Transaksi, di atas bottom nav. */
export function Fab() {
  return (
    <>
      {/* Ruang kosong setinggi FAB supaya konten terakhir nggak ketutup. */}
      <div aria-hidden className="h-16 shrink-0" />
      <Link
        to="/add"
        aria-label="Tambah transaksi"
        className="fixed right-[max(1rem,calc(50vw-14rem+1rem))] bottom-[calc(env(safe-area-inset-bottom)+76px)] z-30 flex size-14 items-center justify-center rounded-[18px] bg-primary text-on-brand shadow-[0_6px_16px_rgba(91,95,141,0.32)]"
      >
        <AddIcon size={26} aria-hidden />
      </Link>
    </>
  )
}
