import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** Pasang (1) dan Masuk (2). Desktop langsung Masuk tanpa progres. */
export const WELCOME_STEP_COUNT = 2

type WelcomeShellProps = {
  /** Nomor langkah; kosong = tanpa progres (desktop). */
  step?: 1 | 2
  children?: ReactNode
  footer?: ReactNode
}

/**
 * Kerangka layar sebelum login: Pasang ke Home Screen lalu Masuk. Latar brand penuh, beda dari
 * `SetupShell` (setelah login) supaya jelas ini belum masuk akun.
 */
export function WelcomeShell({ step, children, footer }: WelcomeShellProps) {
  return (
    <div className="min-h-dvh bg-primary text-on-brand">
      <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-6 pt-[calc(env(safe-area-inset-top)+16px)] pb-[calc(env(safe-area-inset-bottom)+24px)]">
        {step ? (
          <div className="flex flex-col gap-3">
            <div
              className="flex gap-1.5"
              role="progressbar"
              aria-label={`Langkah ${step} dari ${WELCOME_STEP_COUNT}`}
              aria-valuemin={1}
              aria-valuemax={WELCOME_STEP_COUNT}
              aria-valuenow={step}
            >
              {Array.from({ length: WELCOME_STEP_COUNT }, (_, i) => (
                <span key={i} className={cn('h-1 flex-1 rounded-full', i < step ? 'bg-on-brand' : 'bg-on-brand/30')} />
              ))}
            </div>
            <span className="text-sm font-semibold text-on-brand/80">
              Langkah {step} dari {WELCOME_STEP_COUNT} · {step === 1 ? 'Pasang' : 'Masuk'}
            </span>
          </div>
        ) : (
          <span aria-hidden className="h-4" />
        )}
        {children}
        {footer && <div className="mt-auto flex flex-col gap-2.5 pt-4">{footer}</div>}
      </div>
    </div>
  )
}
