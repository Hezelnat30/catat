import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/_app/')({ component: Home })

function Home() {
  const { user } = Route.useRouteContext()

  return (
    <div className="py-8">
      <h1 className="text-2xl font-extrabold tracking-[-0.02em]">Beranda</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Masuk sebagai {user.displayName ?? user.email}. Beranda dibangun di F5.
      </p>
    </div>
  )
}
