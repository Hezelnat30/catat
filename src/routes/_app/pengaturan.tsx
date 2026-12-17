import { createFileRoute } from '@tanstack/react-router'
import { SignOutButton } from '@/features/auth'

// Versi minimal untuk F1 (cuma Keluar). Halaman lengkap dibangun di F7.
export const Route = createFileRoute('/_app/pengaturan')({ component: SettingsPage })

function SettingsPage() {
  return (
    <div className="flex flex-col gap-4 py-8">
      <h1 className="text-2xl font-extrabold tracking-[-0.02em]">Pengaturan</h1>
      <section aria-label="Akun" className="rounded-lg border border-border bg-surface p-1">
        <SignOutButton />
      </section>
    </div>
  )
}
