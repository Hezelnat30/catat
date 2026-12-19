import { Link } from '@tanstack/react-router'
import type { Icon } from '@tabler/icons-react'
import { icons } from '@/constants/icons'

type Tab = {
  to: '/' | '/transaksi' | '/anggaran' | '/pengaturan'
  label: string
  icon: Icon
}

const tabs: readonly Tab[] = [
  { to: '/', label: 'Beranda', icon: icons.home },
  { to: '/transaksi', label: 'Transaksi', icon: icons.transactions },
  { to: '/anggaran', label: 'Anggaran', icon: icons.budget },
  { to: '/pengaturan', label: 'Pengaturan', icon: icons.settings },
]

export function BottomNav() {
  return (
    <nav
      aria-label="Navigasi utama"
      className="bottom-nav fixed inset-x-0 bottom-0 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {tabs.map(({ to, label, icon: TabIcon }) => (
          <li key={to}>
            <Link
              to={to}
              activeOptions={{ exact: to === '/' }}
              viewTransition
              className="group flex min-h-14 flex-col items-center justify-center gap-1 text-2xs font-bold text-muted-foreground data-[status=active]:text-foreground"
            >
              {/* Penanda tab aktif: garis primary 20×3 di atas ikon (PRD §9.2). */}
              <span
                aria-hidden
                className="h-[3px] w-5 rounded-full bg-transparent group-data-[status=active]:bg-primary"
              />
              <TabIcon size={20} aria-hidden className="transition-transform duration-150 group-active:scale-90" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
