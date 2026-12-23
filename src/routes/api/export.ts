import { createFileRoute } from '@tanstack/react-router'
import { handleExport } from '@/features/export/server/handle-export'

// Unduh CSV satu siklus (PRD F8.2). Server-only, sesi dari cookie.
export const Route = createFileRoute('/api/export')({
  server: {
    handlers: {
      GET: ({ request }) => handleExport(request),
    },
  },
})
