import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { MerchantRulesScreen, merchantRulesQueryOptions } from '@/features/merchant-rules'

export const Route = createFileRoute('/_app/settings/merchant-rules')({
  loader: ({ context }) => context.queryClient.ensureQueryData(merchantRulesQueryOptions()),
  pendingComponent: PageSkeleton,
  component: MerchantRulesScreen,
})
