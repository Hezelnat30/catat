import { createFileRoute, Link } from '@tanstack/react-router'
import { icons } from '@/constants/icons'
import { ProfileCard, SignOutButton } from '@/features/auth'

const ShortcutIcon = icons.shortcut
const NextIcon = icons.next

// Versi minimal (Keluar + Shortcut). Halaman lengkap dibangun di F7.
export const Route = createFileRoute('/_app/pengaturan/')({ component: SettingsPage })

function SettingsPage() {
  const { user } = Route.useRouteContext()

  return (
    <div className="flex flex-col gap-4 py-8">
      <h1 className="text-2xl font-extrabold tracking-[-0.02em]">Pengaturan</h1>
      <ProfileCard user={user} />
      <section aria-label="Catat otomatis" className="rounded-lg border border-border bg-surface p-1">
        {/* preload mati: loader halaman Shortcut bisa membuat kode, jangan dipicu hover/tap. */}
        <Link
          to="/pengaturan/shortcut"
          preload={false}
          className="flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-bold"
        >
          <ShortcutIcon size={20} aria-hidden />
          <span className="flex-1">Shortcut</span>
          <NextIcon size={20} aria-hidden className="text-muted-foreground" />
        </Link>
      </section>
      <section aria-label="Akun" className="rounded-lg border border-border bg-surface p-1">
        <SignOutButton />
      </section>
    </div>
  )
}
