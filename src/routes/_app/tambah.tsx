import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { moneySummaryQueryOptions } from '@/features/cycle'
import { QuickAddScreen } from '@/features/transactions'

export const Route = createFileRoute('/_app/tambah')({
  loader: ({ context }) => context.queryClient.ensureQueryData(moneySummaryQueryOptions(context.cycle.id)),
  pendingComponent: PageSkeleton,
  component: AddPage,
})

function AddPage() {
  const { cycle } = Route.useRouteContext()
  return <QuickAddScreen cycleId={cycle.id} />
}
