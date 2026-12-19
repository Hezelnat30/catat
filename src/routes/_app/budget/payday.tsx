import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { PaydayScreen, budgetQueryOptions } from '@/features/budget'

export const Route = createFileRoute('/_app/budget/payday')({
  loader: ({ context }) => context.queryClient.ensureQueryData(budgetQueryOptions(context.cycle.id, context.cycle.id)),
  pendingComponent: PageSkeleton,
  component: PaydayPage,
})

function PaydayPage() {
  const { cycle } = Route.useRouteContext()
  return <PaydayScreen cycleId={cycle.id} />
}
