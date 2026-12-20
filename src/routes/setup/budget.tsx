import { BudgetStep, getSetupState, SETUP_PATHS } from '@/features/setup'
import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/setup/budget')({
  // Setup 5 -> 4 must read the saved budgets again, not reuse the loader snapshot.
  staleTime: 0,
  loader: async () => {
    const state = await getSetupState()
    if (state.wallets.length === 0) throw redirect({ to: SETUP_PATHS.rekening })
    if (!state.payday.day) throw redirect({ to: SETUP_PATHS.gajian })
    return state
  },
  component: () => <BudgetStep state={Route.useLoaderData()} />,
})
