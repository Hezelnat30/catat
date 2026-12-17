import { icons } from '@/constants/icons'
import { getSupabaseBrowserClient } from '@/integrations/supabase/browser'
import { useState } from 'react'

const WalletIcon = icons.wallet

/**
 * Logo Google resmi (4 warna). Pengecualian dari aturan ikon Tabler/currentColor (§9.1.1):
 * logo brand pihak ketiga harus tampil dengan warna aslinya.
 */
function GoogleLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z"
      />
      <path
        fill="#34A853"
        d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"
      />
      <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8z" />
      <path
        fill="#EA4335"
        d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"
      />
    </svg>
  )
}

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
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    })
    // Kalau sukses, browser langsung pindah ke Google; state di bawah cuma kepakai kalau gagal.
    if (signInError) {
      setError('Nggak bisa buka login Google. Coba lagi.')
      setPending(false)
    }
  }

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
