import { Link } from '@tanstack/react-router'
import type { ComponentProps, ReactNode } from 'react'
import { icons } from '@/constants/icons'
import { useIsIos } from '@/hooks/use-install-platform'
import { cn } from '@/lib/cn'
import { MANUAL_SETUP_STEPS, SETUP_PATHS, SETUP_STEPS } from '../constants'
import type { SetupStep } from '../types'

const BackIcon = icons.back

type SetupShellProps = {
  step: SetupStep
  title: string
  description?: ReactNode
  children: ReactNode
  /** Tombol utama di bawah layar. */
  footer: ReactNode
}

/** Langkah yang berlaku di HP ini: selain iPhone berhenti di anggaran (tanpa Shortcut). */
function useSetupSteps(): readonly SetupStep[] {
  return useIsIos() === false ? MANUAL_SETUP_STEPS : SETUP_STEPS
}

/** Kerangka tiap langkah setup: progres semua langkah, judul, isi, tombol di bawah. */
export function SetupShell({ step, title, description, children, footer }: SetupShellProps) {
  const steps = useSetupSteps()
  const index = Math.max(0, steps.indexOf(step))
  const previous = index > 0 ? steps[index - 1] : undefined

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-5 pt-[calc(env(safe-area-inset-top)+16px)] pb-[calc(env(safe-area-inset-bottom)+24px)]">
      <div className="flex gap-1.5" role="progressbar" aria-label={`Setup langkah ${index + 1} dari ${steps.length}`} aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={index + 1}>
        {steps.map((item, i) => (
          <span key={item} className={cn('h-1 flex-1 rounded-full', i <= index ? 'bg-primary' : 'bg-input')} />
        ))}
      </div>

      <div className="flex min-h-11 items-center justify-between">
        <span className="text-sm font-semibold text-muted-foreground">
          Setup {index + 1} dari {steps.length}
        </span>
        {previous && (
          <Link
            to={SETUP_PATHS[previous]}
            preload={false}
            className="flex min-h-11 items-center gap-1 text-sm font-bold text-muted-foreground"
          >
            <BackIcon size={18} aria-hidden />
            Kembali
          </Link>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-extrabold tracking-display">{title}</h1>
        {description && <p className="text-sm leading-normal text-muted-foreground">{description}</p>}
      </div>

      <div className="flex flex-col gap-3.5">{children}</div>

      <div className="mt-auto flex flex-col gap-2.5 pt-4">{footer}</div>
    </div>
  )
}

/** Tombol utama setup (52px, primary). */
export function SetupPrimaryButton({
  children,
  pending,
  ...props
}: { children: ReactNode; pending?: boolean } & Omit<ComponentProps<'button'>, 'children'>) {
  return (
    <button
      disabled={pending}
      className="flex h-13 cursor-pointer items-center justify-center rounded-lg bg-primary text-base font-bold text-primary-foreground disabled:opacity-60"
      {...props}
    >
      {pending ? 'Menyimpan…' : children}
    </button>
  )
}

export function FormError({ error }: { error: unknown }) {
  if (!error) return null
  return (
    <p role="alert" className="text-sm font-bold text-danger">
      {error instanceof Error ? error.message : 'Gagal menyimpan. Coba lagi.'}
    </p>
  )
}
