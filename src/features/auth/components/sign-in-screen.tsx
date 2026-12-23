import { useState } from 'react'
import { icons } from '@/constants/icons'
import { getSupabaseBrowserClient } from '@/integrations/supabase/browser'
import { GoogleLogo } from './google-logo'
import { WelcomeShell } from './welcome-shell'

const WalletIcon = icons.wallet

type SignInScreenProps = {
  /** Diisi kalau balik dari /auth/callback dengan error. */
  callbackFailed: boolean
  /** Langkah 2 setelah Pasang; kosong di desktop (tanpa progres). */
  step?: 2
}

// Desain: canvas "0 · Masuk pakai Google" (Masuk.dc.html). Teks kecil dinaikkan ke 14px (PRD §9.1).
export function SignInScreen({ callbackFailed, step }: SignInScreenProps) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSignIn() {
    setPending(true)
    setError(null)
    const { error: signInError } = await getSupabaseBrowserClient().auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: { prompt: 'select_account' },
      },
    })
    // Kalau sukses, browser langsung pindah ke Google; state di bawah cuma kepakai kalau gagal.
    if (signInError) {
      setError('Nggak bisa buka login Google. Coba lagi.')
      setPending(false)
    }
  }

  const message = error ?? (callbackFailed ? 'Login gagal atau dibatalkan. Coba lagi.' : null)

  return (
    <WelcomeShell
      step={step}
      footer={
        <>
          {message && (
            <p role="alert" className="rounded-md bg-danger-subtle px-4 py-3 text-sm font-bold text-foreground">
              {message}
            </p>
          )}
          <button
            type="button"
            onClick={handleSignIn}
            disabled={pending}
            className="flex h-13 cursor-pointer items-center justify-center gap-2.5 rounded-[14px] bg-surface text-base font-bold text-foreground disabled:text-disabled-foreground"
          >
            <GoogleLogo />
            {pending ? 'Membuka Google…' : 'Lanjut dengan Google'}
          </button>
          <p className="mt-1.5 text-center text-sm leading-normal">
            Screenshot nggak pernah disimpan. Yang dikirim ke server cuma teks hasil baca di iPhone.
          </p>
        </>
      }
    >
      <span className="mt-6 flex size-16 items-center justify-center rounded-[18px] bg-surface text-primary">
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
    </WelcomeShell>
  )
}
