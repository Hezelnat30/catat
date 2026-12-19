import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { moneySummaryQueryOptions } from '@/features/cycle'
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

function DraftPage() {
  const { draftId } = Route.useParams()
  const { cycle } = Route.useRouteContext()
  return <ReviewScreen draftId={draftId} cycleId={cycle.id} />
}
