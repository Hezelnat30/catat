import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { PaydaySettingsScreen, paydaySettingsQueryOptions } from '@/features/budget'

export const Route = createFileRoute('/_app/settings/payday')({
  loader: ({ context }) => context.queryClient.ensureQueryData(paydaySettingsQueryOptions(context.cycle.id)),
  pendingComponent: PageSkeleton,
  component: PaydaySettingsPage,
})

function PaydaySettingsPage() {
  const { cycle } = Route.useRouteContext()
  // key: setelah simpan, siklus bisa berganti; form mulai lagi dari data baru.
  return <PaydaySettingsScreen key={cycle.id} cycleId={cycle.id} />
}
