import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { sessionQueryOptions } from '@/features/auth'

// Layout setup: wajib login, tanpa bottom nav. Setup yang sudah selesai nggak bisa dibuka lagi.
export const Route = createFileRoute('/setup')({
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData(sessionQueryOptions())
    if (!user) throw redirect({ to: '/sign-in' })
    if (user.setupCompletedAt) throw redirect({ to: '/' })
    return { user }
  },
  component: Outlet,
})
