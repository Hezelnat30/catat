import type { Icon } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { icons } from '@/constants/icons'

type Tab = {
  to: '/' | '/transactions' | '/add' | '/budget' | '/settings'
  label: string
  icon: Icon
  prominent?: boolean
}

const tabs: readonly Tab[] = [
  { to: '/', label: 'Beranda', icon: icons.home },
  { to: '/transactions', label: 'Transaksi', icon: icons.transactions },
  { to: '/add', label: 'Tambah', icon: icons.add, prominent: true },
  { to: '/budget', label: 'Anggaran', icon: icons.budget },
  { to: '/settings', label: 'Pengaturan', icon: icons.settings },
]

export function BottomNav() {
  return (
    <nav
      aria-label="Navigasi utama"
      className="bottom-nav fixed inset-x-0 bottom-0 border-t pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {tabs.map(({ to, label, icon: TabIcon, prominent }) => (
          <li key={to}>
            <Link
              to={to}
              activeOptions={{ exact: to === '/' }}
              viewTransition
              aria-label={prominent ? 'Tambah transaksi' : undefined}
              className="group relative flex min-h-14 flex-col items-center justify-end gap-1 pb-1 text-2xs font-bold text-muted-foreground data-[status=active]:text-foreground"
            >
              {prominent ? (
                <span
                  aria-hidden
                 className="absolute -top-1.5 left-1/2 flex size-14 -translate-x-1/2 items-center justify-center rounded-full bg-primary text-on-brand"
                >
                  <TabIcon size={30} aria-hidden />
                </span>
              ) : (
                <>
                  {/* Penanda tab aktif: garis primary 20×3 di atas ikon (PRD §9.2). */}
                  <span
                    aria-hidden
                    className="h-0.75 w-5 rounded-full bg-transparent group-data-[status=active]:bg-primary group-data-[status=active]:[view-transition-name:nav-indicator]"
                  />
                  <TabIcon
                    size={20}
                    aria-hidden
                    className="transition-transform duration-150 group-active:scale-90"
                  />
                  {label}
                </>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
