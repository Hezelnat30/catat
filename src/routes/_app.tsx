import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { BottomNav } from '@/components/bottom-nav'
import { sessionQueryOptions } from '@/features/auth'

export const Route = createFileRoute('/_app')({
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData(sessionQueryOptions())
    if (!user) throw redirect({ to: '/masuk' })
    // TODO F4: arahkan ke /setup/* kalau user.setupCompletedAt masih null.
    return { user }
  },
  component: AppLayout,
})

function AppLayout() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col pt-[env(safe-area-inset-top)]">
      <main className="flex-1 px-4 pb-24">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  )
}
