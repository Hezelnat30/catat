import { createFileRoute, Link } from '@tanstack/react-router'
import { icons } from '@/constants/icons'
import { connectTokensQueryOptions, ShortcutTokensPanel } from '@/features/tokens'

const BackIcon = icons.back

export const Route = createFileRoute('/_app/pengaturan/shortcut')({
  loader: ({ context }) => context.queryClient.ensureQueryData(connectTokensQueryOptions()),
  component: ShortcutSettingsPage,
})

function ShortcutSettingsPage() {
  return (
    <div className="flex flex-col gap-4 py-8">
      <Link
        to="/pengaturan"
        className="-ml-1 flex min-h-11 w-fit items-center gap-1 text-sm font-bold text-muted-foreground"
      >
        <BackIcon size={20} aria-hidden />
        Pengaturan
      </Link>
      <h1 className="text-2xl font-extrabold tracking-[-0.02em]">Shortcut</h1>
      <p className="text-sm text-muted-foreground">
        Kode koneksi dipakai Shortcut “Catat” buat kirim struk. Satu kode per perangkat. Kalau HP
        hilang, cabut kodenya di sini.
      </p>
      <ShortcutTokensPanel />
    </div>
  )
}
