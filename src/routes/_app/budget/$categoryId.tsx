import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { CategoryDetailScreen, categoryDetailQueryOptions } from '@/features/budget'

type Search = { cycle?: string }

export const Route = createFileRoute('/_app/budget/$categoryId')({
  validateSearch: (search: Record<string, unknown>): Search =>
    typeof search.cycle === 'string' && search.cycle ? { cycle: search.cycle } : {},
  loaderDeps: ({ search }) => ({ cycleId: search.cycle ?? null }),
  loader: ({ context, params, deps }) =>
    context.queryClient.ensureQueryData(categoryDetailQueryOptions(deps.cycleId ?? context.cycle.id, params.categoryId)),
  pendingComponent: PageSkeleton,
  component: CategoryPage,
})

function CategoryPage() {
  const { cycle } = Route.useRouteContext()
  const { categoryId } = Route.useParams()
  const { cycle: selected } = Route.useSearch()
  const cycleId = selected ?? cycle.id
  return <CategoryDetailScreen key={cycleId} cycleId={cycleId} categoryId={categoryId} isCurrent={cycleId === cycle.id} />
}
