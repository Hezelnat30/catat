import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { moneySummaryQueryOptions } from '@/features/cycle'
import { TransactionsScreen, transactionsQueryOptions } from '@/features/transactions'

type Search = { wallet?: string; type?: 'expense' | 'income' }

export const Route = createFileRoute('/_app/transactions/')({
  validateSearch: (search: Record<string, unknown>): Search => ({
    ...(typeof search.wallet === 'string' && search.wallet ? { wallet: search.wallet } : {}),
    ...(search.type === 'expense' || search.type === 'income' ? { type: search.type } : {}),
  }),
  loaderDeps: ({ search }) => ({ walletId: search.wallet ?? null, type: search.type ?? null }),
  loader: ({ context, deps }) =>
    Promise.all([
      context.queryClient.ensureQueryData(moneySummaryQueryOptions(context.cycle.id)),
      context.queryClient.ensureInfiniteQueryData(transactionsQueryOptions(deps)),
    ]),
  pendingComponent: PageSkeleton,
  component: TransactionsPage,
})

function TransactionsPage() {
  const { cycle } = Route.useRouteContext()
  const { wallet, type } = Route.useSearch()
  return <TransactionsScreen cycleId={cycle.id} walletId={wallet ?? null} type={type ?? null} />
}
