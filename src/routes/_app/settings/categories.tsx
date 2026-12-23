import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { CategorySettingsScreen, categorySettingsQueryOptions } from '@/features/categories'

export const Route = createFileRoute('/_app/settings/categories')({
  loader: ({ context }) => context.queryClient.ensureQueryData(categorySettingsQueryOptions()),
  pendingComponent: PageSkeleton,
  component: CategorySettingsPage,
})

function CategorySettingsPage() {
  const { cycle } = Route.useRouteContext()
  return <CategorySettingsScreen cycleId={cycle.id} />
}
