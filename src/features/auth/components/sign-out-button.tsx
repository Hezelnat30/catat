import { icons } from '@/constants/icons'
import { getSupabaseBrowserClient } from '@/integrations/supabase/browser'
import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useState } from 'react'

const SignOutIcon = icons.signOut

export function SignOutButton({ label = 'Keluar' }: { label?: string }) {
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
      className="flex min-h-11 w-full items-center gap-3 cursor-pointer rounded-md px-3 text-sm font-bold text-danger disabled:text-disabled-foreground"
    >
      <SignOutIcon size={20} aria-hidden />
      {pending ? 'Keluar…' : label}
    </button>
  )
}
