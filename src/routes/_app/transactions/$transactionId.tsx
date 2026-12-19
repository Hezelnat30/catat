import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { moneySummaryQueryOptions } from '@/features/cycle'
import { TransactionDetailScreen, transactionQueryOptions } from '@/features/transactions'

export const Route = createFileRoute('/_app/transactions/$transactionId')({
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(transactionQueryOptions(params.transactionId)),
      context.queryClient.ensureQueryData(moneySummaryQueryOptions(context.cycle.id)),
    ]),
  pendingComponent: PageSkeleton,
  component: DetailPage,
})

function DetailPage() {
  const { transactionId } = Route.useParams()
  const { cycle } = Route.useRouteContext()
  return <TransactionDetailScreen transactionId={transactionId} cycleId={cycle.id} />
}
