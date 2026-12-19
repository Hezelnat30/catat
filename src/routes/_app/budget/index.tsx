import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { BudgetScreen, budgetQueryOptions } from '@/features/budget'

type Search = { cycle?: string }

export const Route = createFileRoute('/_app/budget/')({
  validateSearch: (search: Record<string, unknown>): Search =>
    typeof search.cycle === 'string' && search.cycle ? { cycle: search.cycle } : {},
  loaderDeps: ({ search }) => ({ cycleId: search.cycle ?? null }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(budgetQueryOptions(deps.cycleId ?? context.cycle.id, context.cycle.id)),
  pendingComponent: PageSkeleton,
  component: BudgetPage,
})

function BudgetPage() {
  const { cycle } = Route.useRouteContext()
  const { cycle: selected } = Route.useSearch()
  return <BudgetScreen cycleId={selected ?? cycle.id} currentCycleId={cycle.id} />
}
