import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { ExportScreen, exportCyclesQueryOptions } from '@/features/export'

export const Route = createFileRoute('/_app/settings/export')({
  loader: ({ context }) => context.queryClient.ensureQueryData(exportCyclesQueryOptions()),
  pendingComponent: PageSkeleton,
  component: ExportPage,
})

function ExportPage() {
  const { cycle } = Route.useRouteContext()
  return <ExportScreen currentCycleId={cycle.id} />
}
