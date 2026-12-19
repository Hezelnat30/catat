import { createFileRoute } from '@tanstack/react-router'
import { handleConnect } from '@/features/tokens/server/handle-connect'

// Dipanggil Shortcut iOS "Catat" setelah menyimpan kode dari tombol Hubungkan. Server-only.
export const Route = createFileRoute('/api/connect')({
  server: {
    handlers: {
      POST: ({ request }) => handleConnect(request),
    },
  },
})
