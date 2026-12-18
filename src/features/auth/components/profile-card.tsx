import type { SessionUser } from '../types'
import { GoogleLogo } from './google-logo'

type ProfileCardProps = { user: SessionUser }

/** Kartu profil di atas Pengaturan: inisial, nama, email, dan chip akun Google (desain canvas). */
export function ProfileCard({ user }: ProfileCardProps) {
  const name = user.displayName ?? user.email ?? 'Pengguna'
  const initial = name.trim().charAt(0).toUpperCase()

  return (
    <section
      aria-label="Profil"
      className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4"
    >
      <span
        aria-hidden
        className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-extrabold text-on-brand"
      >
        {initial}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-base font-bold">{name}</span>
        {user.email && <span className="truncate text-sm text-muted-foreground">{user.email}</span>}
      </div>
      <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-sm font-bold">
        <GoogleLogo size={16} />
        Google
      </span>
    </section>
  )
}
