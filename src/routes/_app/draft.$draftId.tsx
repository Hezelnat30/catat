import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { HomeScreen, moneySummaryQueryOptions } from '@/features/cycle'
import { ReviewScreen, reviewQueryOptions } from '@/features/drafts'

export const Route = createFileRoute('/_app/draft/$draftId')({
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(reviewQueryOptions(params.draftId)),
      context.queryClient.ensureQueryData(moneySummaryQueryOptions(context.cycle.id)),
    ]),
  pendingComponent: PageSkeleton,
  component: DraftPage,
})

/** Beranda tetap dirender di belakang drawer, jadi tutup drawer = langsung balik ke Beranda. */
function DraftPage() {
  const { draftId } = Route.useParams()
  const { cycle } = Route.useRouteContext()
  return (
    <>
      <HomeScreen cycleId={cycle.id} />
      <ReviewScreen draftId={draftId} cycleId={cycle.id} />
    </>
  )
}
