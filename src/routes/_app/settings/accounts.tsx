import { createFileRoute } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { masterDataQueryOptions } from '@/features/master-data'
import { AccountsScreen, accountsQueryOptions } from '@/features/wallets'

export const Route = createFileRoute('/_app/settings/accounts')({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(accountsQueryOptions()),
      context.queryClient.ensureQueryData(masterDataQueryOptions('bank')),
    ]),
  pendingComponent: PageSkeleton,
  component: AccountsScreen,
})
