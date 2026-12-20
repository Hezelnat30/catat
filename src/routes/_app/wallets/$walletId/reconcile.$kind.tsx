import { createFileRoute, notFound } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { moneySummaryQueryOptions } from '@/features/cycle'
import { ReconcileFormScreen, type ReconcileFormKind, walletDetailQueryOptions } from '@/features/wallets'

type Search = { actual: number }

export const Route = createFileRoute('/_app/wallets/$walletId/reconcile/$kind')({
  validateSearch: (search: Record<string, unknown>): Search => {
    const actual = Number(search.actual)
    return { actual: Number.isSafeInteger(actual) && actual >= 0 ? actual : 0 }
  },
  loader: ({ context, params }) => {
    if (params.kind !== 'expense' && params.kind !== 'income') throw notFound()
    return Promise.all([
      context.queryClient.ensureQueryData(walletDetailQueryOptions(params.walletId, context.cycle.id)),
      context.queryClient.ensureQueryData(moneySummaryQueryOptions(context.cycle.id)),
    ])
  },
  pendingComponent: PageSkeleton,
  component: ReconcileFormPage,
})

function ReconcileFormPage() {
  const { cycle } = Route.useRouteContext()
  const { walletId, kind: rawKind } = Route.useParams()
  // Loader sudah menolak nilai lain; ini cuma penyempitan tipe.
  const kind: ReconcileFormKind = rawKind === 'income' ? 'income' : 'expense'
  const { actual } = Route.useSearch()
  return <ReconcileFormScreen key={`${walletId}-${kind}`} walletId={walletId} cycleId={cycle.id} kind={kind} actual={actual} />
}
