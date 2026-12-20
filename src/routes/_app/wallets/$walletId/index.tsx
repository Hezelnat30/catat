import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { transactionsQueryOptions } from '@/features/transactions'
import { WalletDetailScreen, walletDetailQueryOptions } from '@/features/wallets'

export const Route = createFileRoute('/_app/wallets/$walletId/')({
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(walletDetailQueryOptions(params.walletId, context.cycle.id)),
      context.queryClient.ensureInfiniteQueryData(transactionsQueryOptions({ walletId: params.walletId, type: null })),
    ]),
  pendingComponent: PageSkeleton,
  component: WalletPage,
})

function WalletPage() {
  const { cycle } = Route.useRouteContext()
  const { walletId } = Route.useParams()
  return <WalletDetailScreen key={walletId} walletId={walletId} cycleId={cycle.id} />
}
