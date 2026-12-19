import { createFileRoute } from '@tanstack/react-router'
import { getSetupState, WalletsStep } from '@/features/setup'

export const Route = createFileRoute('/setup/rekening')({
  loader: () => getSetupState(),
  component: () => <WalletsStep wallets={Route.useLoaderData().wallets} />,
})
