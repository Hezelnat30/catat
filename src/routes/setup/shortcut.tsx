import { createFileRoute } from '@tanstack/react-router'
import { ShortcutStep } from '@/features/setup'
import { ensureConnection } from '@/features/tokens'

export const Route = createFileRoute('/setup/shortcut')({
  // Sama seperti /pengaturan/shortcut: loader bisa membuat kode, jadi jangan di-cache.
  loader: () => ensureConnection(),
  gcTime: 0,
  component: () => <ShortcutStep connection={Route.useLoaderData()} />,
})
