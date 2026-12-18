import { useState } from 'react'
import type { SessionUser } from '../types'
import { GoogleLogo } from './google-logo'

const avatarClass = 'flex size-12 shrink-0 items-center justify-center rounded-full'

function Avatar({ name, avatarUrl }: { name: string; avatarUrl: string | null }) {
  // State perlu: kalau URL foto gagal dimuat (expired, diblokir), jatuh ke inisial.
  const [failed, setFailed] = useState(false)

  if (avatarUrl && !failed) {
    return (
      <img
        src={avatarUrl}
        alt=""
        // Foto Google sering menolak request yang membawa referrer.
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${avatarClass} object-cover`}
      />
    )
  }

  return (
    <span aria-hidden className={`${avatarClass} bg-primary text-lg font-extrabold text-on-brand`}>
      {name.trim().charAt(0).toUpperCase()}
    </span>
  )
}

/** Kartu profil di atas Pengaturan: foto (atau inisial), nama, email, chip akun Google. */
export function ProfileCard({ user }: { user: SessionUser }) {
  const name = user.displayName ?? user.email ?? 'Pengguna'

  return (
    <section
      aria-label="Profil"
      className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4"
    >
      <Avatar name={name} avatarUrl={user.avatarUrl} />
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
