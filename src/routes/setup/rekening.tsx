import { createFileRoute } from '@tanstack/react-router'
import { masterDataQueryOptions } from '@/features/master-data'
import { getSetupState, WalletsStep } from '@/features/setup'

export const Route = createFileRoute('/setup/rekening')({
  loader: async ({ context }) => {
    const [state] = await Promise.all([
      getSetupState(),
      context.queryClient.ensureQueryData(masterDataQueryOptions('bank')),
    ])
    return state
  },
  component: () => {
    const { wallets, receiptBanks } = Route.useLoaderData()
    return <WalletsStep wallets={wallets} receiptBanks={receiptBanks} />
  },
})
