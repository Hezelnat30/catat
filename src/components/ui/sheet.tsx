import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

type SheetProps = {
  /** Judul buat pembaca layar. */
  label: string
  /** Tap area gelap di atas sheet. */
  onDismiss?: () => void
  children: ReactNode
  className?: string
}

/** Bottom sheet layar penuh (Review draft, Pilih pos). Dirender kondisional oleh pemanggilnya. */
export function Sheet({ label, onDismiss, children, className }: SheetProps) {
  return (
    <div role="dialog" aria-modal="true" aria-label={label} className="fixed inset-0 z-50 flex flex-col">
      <button
        type="button"
        aria-label="Tutup"
        tabIndex={-1}
        onClick={onDismiss}
        className="h-[calc(env(safe-area-inset-top)+40px)] shrink-0 cursor-default bg-foreground/70"
      />
      <div
        className={cn(
          'mx-auto -mt-px flex w-full max-w-md min-h-0 flex-1 flex-col gap-4 overflow-y-auto rounded-t-3xl bg-background px-5 pt-2.5 pb-[calc(env(safe-area-inset-bottom)+20px)]',
          className,
        )}
      >
        <span aria-hidden className="h-1.25 w-10 shrink-0 self-center rounded-full bg-input" />
        {children}
      </div>
    </div>
  )
}
