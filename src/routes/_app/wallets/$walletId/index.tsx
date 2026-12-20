import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { transactionsQueryOptions } from '@/features/transactions'
import { WalletDetailScreen, walletDetailQueryOptions } from '@/features/wallets'

/** `since` (ISO) = transaksi sejak cocokkan terakhir, dari link di sheet Cocokkan saldo. */
type Search = { since?: string }

export const Route = createFileRoute('/_app/wallets/$walletId/')({
  validateSearch: (search: Record<string, unknown>): Search =>
    typeof search.since === 'string' && !Number.isNaN(Date.parse(search.since)) ? { since: search.since } : {},
  loaderDeps: ({ search }) => ({ since: search.since ?? null }),
  loader: ({ context, params, deps }) =>
    Promise.all([
      context.queryClient.ensureQueryData(walletDetailQueryOptions(params.walletId, context.cycle.id)),
      context.queryClient.ensureInfiniteQueryData(
        transactionsQueryOptions({ walletId: params.walletId, type: null, since: deps.since }),
      ),
    ]),
  pendingComponent: PageSkeleton,
  component: WalletPage,
})

function WalletPage() {
  const { cycle } = Route.useRouteContext()
  const { walletId } = Route.useParams()
  const { since } = Route.useSearch()
  return <WalletDetailScreen key={walletId} walletId={walletId} cycleId={cycle.id} since={since ?? null} />
}
