import { icons } from '@/constants/icons'
import { getSupabaseBrowserClient } from '@/integrations/supabase/browser'
import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useState } from 'react'

const SignOutIcon = icons.signOut

export function SignOutButton({ label = 'Keluar', variant = 'text' }: { label?: string; variant?: 'text' | 'outline' }) {
  const queryClient = useQueryClient()
  const router = useRouter()
  const [pending, setPending] = useState(false)

  async function handleSignOut() {
    setPending(true)
    await getSupabaseBrowserClient().auth.signOut()
    queryClient.clear()
    await router.navigate({ to: '/sign-in' })
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={pending}
      className={
        variant === 'outline'
          ? 'flex h-13 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-danger bg-surface text-base font-bold text-danger hover:bg-danger-subtle disabled:opacity-60'
          : 'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-3 text-sm font-bold text-danger disabled:text-disabled-foreground'
      }
    >
      <SignOutIcon size={20} aria-hidden />
      {pending ? 'Keluar…' : label}
    </button>
  )
}
