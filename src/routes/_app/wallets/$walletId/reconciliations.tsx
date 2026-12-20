import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { ReconciliationsScreen, reconciliationsQueryOptions } from '@/features/wallets'

export const Route = createFileRoute('/_app/wallets/$walletId/reconciliations')({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(reconciliationsQueryOptions(params.walletId)),
  pendingComponent: PageSkeleton,
  component: ReconciliationsPage,
})

function ReconciliationsPage() {
  const { walletId } = Route.useParams()
  return <ReconciliationsScreen key={walletId} walletId={walletId} />
}
