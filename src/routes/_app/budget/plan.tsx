import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { PlanScreen, budgetQueryOptions } from '@/features/budget'

type Search = { target: 'current' | 'next' }

export const Route = createFileRoute('/_app/budget/plan')({
  validateSearch: (search: Record<string, unknown>): Search => ({ target: search.target === 'next' ? 'next' : 'current' }),
  loader: ({ context }) => context.queryClient.ensureQueryData(budgetQueryOptions(context.cycle.id, context.cycle.id)),
  pendingComponent: PageSkeleton,
  component: PlanPage,
})

function PlanPage() {
  const { cycle } = Route.useRouteContext()
  const { target } = Route.useSearch()
  // key: ganti target = form baru dengan nilai awal yang sesuai.
  return <PlanScreen key={target} cycleId={cycle.id} target={target} />
}
