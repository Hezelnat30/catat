import type { ReactNode } from 'react'

type FormRowProps = { htmlFor?: string; labelId?: string; label: string; hint?: string; children: ReactNode }

/**
 * Tata letak satu baris field di kartu form: label (+ hint) kiri, kontrol kanan, tinggi ≥56px.
 * Internal `components/forms`, sengaja nggak masuk barrel.
 */
export function FormRow({ htmlFor, labelId, label, hint, children }: FormRowProps) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-3 px-4">
      <label id={labelId} htmlFor={htmlFor} className="flex shrink-0 flex-col">
        <span className="text-sm text-muted-foreground">{label}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </label>
      {children}
    </div>
  )
}
