import { Link } from '@tanstack/react-router'
import { House, PieChart, ReceiptText, Settings, type LucideIcon } from 'lucide-react'

type Tab = {
  to: '/' | '/transaksi' | '/anggaran' | '/pengaturan'
  label: string
  icon: LucideIcon
}

const tabs: readonly Tab[] = [
  { to: '/', label: 'Beranda', icon: House },
  { to: '/transaksi', label: 'Transaksi', icon: ReceiptText },
  { to: '/anggaran', label: 'Anggaran', icon: PieChart },
  { to: '/pengaturan', label: 'Pengaturan', icon: Settings },
]

export function BottomNav() {
  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed inset-x-0 bottom-0 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {tabs.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <Link
              to={to}
              activeOptions={{ exact: to === '/' }}
              className="group flex min-h-14 flex-col items-center justify-center gap-1 text-2xs font-bold text-muted-foreground data-[status=active]:text-foreground"
            >
              <span
                aria-hidden
                className="h-1 w-5 rounded-full bg-transparent group-data-[status=active]:bg-primary"
              />
              <Icon className="size-6" aria-hidden />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
