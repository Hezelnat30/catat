import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { moneySummaryQueryOptions } from '@/features/cycle'
import { QuickAddScreen } from '@/features/transactions'

/** Prefill dari Cocokkan saldo → "Dipindah dari rekening lain" (PRD bagian 3.9). */
type Search = { kind?: 'transfer'; to?: string; amount?: number }

export const Route = createFileRoute('/_app/add')({
  validateSearch: (search: Record<string, unknown>): Search => {
    const amount = Number(search.amount)
    return {
      ...(search.kind === 'transfer' ? { kind: 'transfer' as const } : {}),
      ...(typeof search.to === 'string' && search.to ? { to: search.to } : {}),
      ...(Number.isSafeInteger(amount) && amount > 0 ? { amount } : {}),
    }
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(moneySummaryQueryOptions(context.cycle.id)),
  pendingComponent: PageSkeleton,
  component: AddPage,
})

function AddPage() {
  const { cycle } = Route.useRouteContext()
  const search = Route.useSearch()
  return <QuickAddScreen key={JSON.stringify(search)} cycleId={cycle.id} prefill={search} />
}
