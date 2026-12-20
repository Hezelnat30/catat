import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { BudgetScreen, budgetQueryOptions } from '@/features/budget'

type Search = { cycle?: string; view?: 'plan' }

export const Route = createFileRoute('/_app/budget/')({
  validateSearch: (search: Record<string, unknown>): Search => ({
    ...(typeof search.cycle === 'string' && search.cycle ? { cycle: search.cycle } : {}),
    ...(search.view === 'plan' ? { view: 'plan' as const } : {}),
  }),
  loaderDeps: ({ search }) => ({ cycleId: search.cycle ?? null }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(budgetQueryOptions(deps.cycleId ?? context.cycle.id, context.cycle.id)),
  pendingComponent: PageSkeleton,
  component: BudgetPage,
})

function BudgetPage() {
  const { cycle } = Route.useRouteContext()
  const { cycle: selected, view } = Route.useSearch()
  const cycleId = selected ?? cycle.id
  // key: ganti periode/mode = state form & sheet mulai dari awal.
  return <BudgetScreen key={`${cycleId}:${view ?? ''}`} cycleId={cycleId} currentCycleId={cycle.id} view={view ?? 'current'} />
}
