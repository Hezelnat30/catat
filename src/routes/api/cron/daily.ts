import { createFileRoute } from '@tanstack/react-router'
import { handleDailyCron } from '@/features/notifications/server/handle-daily-cron'

// Dipanggil Vercel Cron sekali sehari, 08.00 WIB (PRD bagian 7.2). Server-only, tanpa UI.
export const Route = createFileRoute('/api/cron/daily')({
  server: {
    handlers: {
      GET: ({ request }) => handleDailyCron(request),
    },
  },
})
