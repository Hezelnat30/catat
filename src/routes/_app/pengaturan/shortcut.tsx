import { createFileRoute, Link } from '@tanstack/react-router'
import { icons } from '@/constants/icons'
import { ensureConnection, ShortcutConnectionCard } from '@/features/tokens'

const BackIcon = icons.back

export const Route = createFileRoute('/_app/pengaturan/shortcut')({
  // Loader bisa membuat kode (sekali, kalau belum ada). gcTime 0: kode utuh nggak boleh
  // nyangkut di cache router lalu tampil lagi waktu halaman dibuka ulang.
  loader: () => ensureConnection(),
  gcTime: 0,
  component: ShortcutSettingsPage,
})

function ShortcutSettingsPage() {
  const connection = Route.useLoaderData()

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
        Shortcut “Catat” pakai kode ini buat kirim struk. Kalau HP hilang atau ganti HP, buat kode
        baru di sini.
      </p>
      <ShortcutConnectionCard initial={connection} />
    </div>
  )
}
