import { createFileRoute, Link, type LinkProps } from '@tanstack/react-router'
import type { ComponentType, ReactNode } from 'react'
import { icons } from '@/constants/icons'
import { ProfileCard, SignOutButton } from '@/features/auth'
import { useIsIos } from '@/hooks/use-install-platform'

const NextIcon = icons.next

export const Route = createFileRoute('/_app/settings/')({ component: SettingsPage })

type SettingsLinkProps = {
  to: LinkProps['to']
  icon: ComponentType<{ size?: number; 'aria-hidden'?: boolean }>
  label: string
  /** Matikan preload kalau loader tujuan menulis data (Shortcut membuat kode koneksi). */
  preload?: false
}

function SettingsLink({ to, icon: Icon, label, preload }: SettingsLinkProps) {
  return (
    <Link to={to} preload={preload} className="flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-bold">
      <Icon size={20} aria-hidden />
      <span className="flex-1">{label}</span>
      <NextIcon size={20} aria-hidden className="text-muted-foreground" />
    </Link>
  )
}

function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-extrabold">{title}</h2>
      <div className="flex flex-col rounded-lg border border-border bg-surface p-1">{children}</div>
    </section>
  )
}

function SettingsPage() {
  const { user } = Route.useRouteContext()
  // Shortcut + ingatan merchant cuma berguna di iPhone (Back Tap). `null` = belum tahu, tampilkan.
  const canCapture = useIsIos() !== false

  return (
    <div className="flex flex-col gap-5 py-8">
      <h1 className="text-2xl font-extrabold tracking-display">Pengaturan</h1>
      <ProfileCard user={user} />
      <SettingsGroup title="Uang">
        <SettingsLink to="/settings/accounts" icon={icons.wallet} label="Rekening" />
        <SettingsLink to="/settings/payday" icon={icons.payday} label="Gajian" />
        <SettingsLink to="/settings/export" icon={icons.exportCsv} label="Unduh CSV" />
      </SettingsGroup>
      {canCapture && (
        <SettingsGroup title="Catat otomatis">
          <SettingsLink to="/settings/shortcut" icon={icons.shortcut} label="Shortcut" preload={false} />
          <SettingsLink to="/settings/merchant-rules" icon={icons.merchantMemory} label="Ingatan merchant" />
        </SettingsGroup>
      )}
      {user.canUsePush && (
        <SettingsGroup title="Pengingat">
          <SettingsLink to="/settings/notifications" icon={icons.notifications} label="Notifikasi" />
        </SettingsGroup>
      )}
      <SettingsGroup title="Akun">
        <SignOutButton />
      </SettingsGroup>
    </div>
  )
}
