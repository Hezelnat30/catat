import { createFileRoute, redirect } from '@tanstack/react-router'
import { getSetupState, PaydayStep, SETUP_PATHS } from '@/features/setup'

export const Route = createFileRoute('/setup/payday')({
  loader: async () => {
    const state = await getSetupState()
    if (state.wallets.length === 0) throw redirect({ to: SETUP_PATHS.rekening })
    return state
  },
  component: () => <PaydayStep state={Route.useLoaderData()} />,
})
