import { createFileRoute, redirect } from '@tanstack/react-router'
import { sessionQueryOptions, WelcomeFlow } from '@/features/auth'

type SignInSearch = { error?: 'auth'; browser?: true }

export const Route = createFileRoute('/sign-in')({
  validateSearch: (search: Record<string, unknown>): SignInSearch => ({
    ...(search.error === 'auth' ? { error: 'auth' as const } : {}),
    ...(search.browser === true || search.browser === 'true' ? { browser: true as const } : {}),
  }),
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData(sessionQueryOptions())
    if (user) throw redirect({ to: '/' })
  },
  component: SignInPage,
})

function SignInPage() {
  const { error, browser } = Route.useSearch()
  return <WelcomeFlow callbackFailed={error === 'auth'} inBrowser={browser === true} />
}
