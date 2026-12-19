import { createFileRoute, redirect } from '@tanstack/react-router'
import { SignInScreen, sessionQueryOptions } from '@/features/auth'

type MasukSearch = { error?: 'auth' }

export const Route = createFileRoute('/sign-in')({
  validateSearch: (search: Record<string, unknown>): MasukSearch =>
    search.error === 'auth' ? { error: 'auth' } : {},
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData(sessionQueryOptions())
    if (user) throw redirect({ to: '/' })
  },
  component: MasukPage,
})

function MasukPage() {
  const { error } = Route.useSearch()
  return <SignInScreen callbackFailed={error === 'auth'} />
}
