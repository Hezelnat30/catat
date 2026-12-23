import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { icons } from '@/constants/icons'

const BackIcon = icons.back

type PageHeaderProps = {
  title: string
  subtitle?: string
  /** Halaman induk. Label dipakai buat pembaca layar ("Kembali ke Pengaturan"). */
  back: { to: '/' | '/settings' | '/budget'; label: string }
  /** Aksi di kanan judul (mis. tombol Tambah). */
  action?: ReactNode
}

/** Judul sub-halaman + tombol kembali ke halaman induknya. */
export function PageHeader({ title, subtitle, back, action }: PageHeaderProps) {
  return (
    <header className="flex items-center gap-2">
      <Link to={back.to} aria-label={`Kembali ke ${back.label}`} className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-full">
        <BackIcon size={24} aria-hidden />
      </Link>
      <div className="min-w-0 flex-1">
        <h1 className="text-xl font-extrabold">{title}</h1>
        {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </header>
  )
}
