import { createFileRoute } from '@tanstack/react-router'
import { handleCapture } from '@/features/capture/server/handle-capture'

// Dipanggil Shortcut iOS "Catat" (PRD bagian 7.1). Server-only, nggak punya UI.
export const Route = createFileRoute('/api/capture')({
  server: {
    handlers: {
      POST: ({ request }) => handleCapture(request),
    },
  },
})
