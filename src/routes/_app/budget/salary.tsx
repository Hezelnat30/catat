import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { SalaryScreen, budgetQueryOptions } from '@/features/budget'

export const Route = createFileRoute('/_app/budget/salary')({
  loader: ({ context }) => context.queryClient.ensureQueryData(budgetQueryOptions(context.cycle.id, context.cycle.id)),
  pendingComponent: PageSkeleton,
  component: SalaryPage,
})

function SalaryPage() {
  const { cycle } = Route.useRouteContext()
  return <SalaryScreen cycleId={cycle.id} />
}
