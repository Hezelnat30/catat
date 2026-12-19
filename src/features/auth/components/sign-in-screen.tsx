import { Link } from '@tanstack/react-router'
import { useIosSafariTab } from '@/hooks/use-ios-safari-tab'
import { icons } from '@/constants/icons'
import { getSupabaseBrowserClient } from '@/integrations/supabase/browser'
import { useState } from 'react'
import { GoogleLogo } from './google-logo'

const WalletIcon = icons.wallet

type SignInScreenProps = {
  /** Diisi kalau balik dari /auth/callback dengan error. */
  callbackFailed: boolean
}

// Desain: canvas "0 · Masuk pakai Google" (Masuk.dc.html). Teks kecil dinaikkan ke 14px (PRD §9.1).
export function SignInScreen({ callbackFailed }: SignInScreenProps) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSignIn() {
    setPending(true)
    setError(null)
    const { error: signInError } = await getSupabaseBrowserClient().auth.signInWithOAuth({
      provider: 'google',
        options: {
            redirectTo: `${window.location.origin}/auth/callback`,
            queryParams: { prompt : 'select_account' }
        },
    })
    // Kalau sukses, browser langsung pindah ke Google; state di bawah cuma kepakai kalau gagal.
    if (signInError) {
      setError('Nggak bisa buka login Google. Coba lagi.')
      setPending(false)
    }
  }

  const inSafariTab = useIosSafariTab()
  const message = error ?? (callbackFailed ? 'Login gagal atau dibatalkan. Coba lagi.' : null)

  return (
    <div className="min-h-dvh bg-primary text-on-brand">
      <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-6 pt-[calc(env(safe-area-inset-top)+42px)] pb-[calc(env(safe-area-inset-bottom)+24px)]">
        <span className="flex size-16 items-center justify-center rounded-[18px] bg-surface text-primary">
          <WalletIcon size={32} aria-hidden />
        </span>
        <h1 className="mt-2 text-4xl leading-[1.05] font-extrabold tracking-[-0.03em]">
          Catat duit
          <br />
          sekali ketuk.
        </h1>
        <p className="text-base leading-normal font-medium">
          Back Tap habis bayar, beres. Tanpa iklan, tanpa fitur yang nggak kepakai.
        </p>

        <div className="mt-auto flex flex-col gap-2.5">
          {inSafariTab && (
            <Link
              to="/pasang"
              className="flex min-h-11 items-center justify-center rounded-md border border-on-brand/40 px-4 text-sm font-bold"
            >
              Pasang ke Home Screen dulu biar login nempel →
            </Link>
          )}
          {message && (
            <p
              role="alert"
              className="rounded-md bg-danger-subtle px-4 py-3 text-sm font-bold text-foreground"
            >
              {message}
            </p>
          )}
          <button
            type="button"
            onClick={handleSignIn}
            disabled={pending}
            className="flex h-13 items-center justify-center gap-2.5 cursor-pointer rounded-[14px] bg-surface text-base font-bold text-foreground disabled:text-disabled-foreground"
          >
            <GoogleLogo />
            {pending ? 'Membuka Google…' : 'Lanjut dengan Google'}
          </button>
          <p className="mt-1.5 text-center text-sm leading-normal">
            Screenshot nggak pernah disimpan. Yang dikirim ke server cuma teks hasil baca di iPhone.
          </p>
        </div>
      </div>
    </div>
  )
}
