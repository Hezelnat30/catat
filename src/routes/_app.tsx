import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { BottomNav, OfflineBanner, PullToRefresh } from '@/components/common'
import { Toaster } from '@/components/ui/toast'
import { sessionQueryOptions } from '@/features/auth'
import { currentCycleQueryOptions } from '@/features/cycle'
import { toJakartaDate } from '@/lib/date'

export const Route = createFileRoute('/_app')({
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData(sessionQueryOptions())
    if (!user) throw redirect({ to: '/sign-in' })
    if (!user.setupCompletedAt) throw redirect({ to: '/setup' })
    // Siklus hari ini dibuat kalau belum ada (PRD bagian 6.3), sekali per tanggal Jakarta.
    const cycle = await context.queryClient.ensureQueryData(currentCycleQueryOptions(toJakartaDate()))
    // Tanpa tanggal gajian belum ada siklus: berarti setup belum beres.
    if (!cycle) throw redirect({ to: '/setup' })
    return { user, cycle }
  },
  component: AppLayout,
})

function AppLayout() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col pt-[env(safe-area-inset-top)]">
      <main className="flex-1 px-4 pb-[calc(env(safe-area-inset-bottom)+88px)]">
        <OfflineBanner />
        <PullToRefresh>
          <Outlet />
        </PullToRefresh>
      </main>
      <Toaster />
      <BottomNav />
    </div>
  )
}
