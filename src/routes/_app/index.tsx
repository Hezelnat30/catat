import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { HomeScreen, moneySummaryQueryOptions } from '@/features/cycle'

export const Route = createFileRoute('/_app/')({
  loader: ({ context }) => context.queryClient.ensureQueryData(moneySummaryQueryOptions(context.cycle.id)),
  pendingComponent: PageSkeleton,
  component: Home,
})

function Home() {
  const { cycle } = Route.useRouteContext()
  return <HomeScreen cycleId={cycle.id} />
}
