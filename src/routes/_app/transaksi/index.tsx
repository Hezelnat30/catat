import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { moneySummaryQueryOptions } from '@/features/cycle'
import { TransactionsScreen, transactionsQueryOptions } from '@/features/transactions'

type Search = { rekening?: string }

export const Route = createFileRoute('/_app/transaksi/')({
  validateSearch: (search: Record<string, unknown>): Search =>
    typeof search.rekening === 'string' && search.rekening ? { rekening: search.rekening } : {},
  loaderDeps: ({ search }) => ({ walletId: search.rekening ?? null }),
  loader: ({ context, deps }) =>
    Promise.all([
      context.queryClient.ensureQueryData(moneySummaryQueryOptions(context.cycle.id)),
      context.queryClient.ensureQueryData(transactionsQueryOptions(deps.walletId)),
    ]),
  pendingComponent: PageSkeleton,
  component: TransactionsPage,
})

function TransactionsPage() {
  const { cycle } = Route.useRouteContext()
  const { rekening } = Route.useSearch()
  return <TransactionsScreen cycleId={cycle.id} walletId={rekening ?? null} />
}
