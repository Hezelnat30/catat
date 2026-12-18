import { icons } from '@/constants/icons'

const UnderConstructionIcon = icons.underConstruction

type UnderConstructionProps = { title: string }

/**
 * SEMENTARA. Pengganti halaman yang belum dibangun. Hapus komponen ini (dan ikon
 * `underConstruction`) setelah semua halaman MVP jadi (PRD bagian 13, F9).
 */
export function UnderConstruction({ title }: UnderConstructionProps) {
  return (
    <div className="flex flex-col gap-6 py-8">
      <h1 className="text-2xl font-extrabold tracking-[-0.02em]">{title}</h1>
      <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-surface px-6 py-12 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-warning-subtle text-foreground">
          <UnderConstructionIcon size={24} aria-hidden />
        </span>
        <p className="text-base font-bold">Lagi dibangun</p>
        <p className="text-sm text-muted-foreground">Halaman ini segera hadir.</p>
      </div>
    </div>
  )
}
