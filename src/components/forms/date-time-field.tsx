import { fromJakartaInputValue, toJakartaInputValue } from '@/lib/date'

type DateTimeFieldProps = {
  id: string
  label: string
  hint?: string
  /** ISO. */
  value: string
  onChange: (iso: string) => void
}

/** Waktu transaksi pakai picker native (`datetime-local`), dibaca & ditulis dalam jam Jakarta. */
export function DateTimeField({ id, label, hint, value, onChange }: DateTimeFieldProps) {
  return (
    <div className="flex min-h-16 items-center justify-between gap-3 px-4">
      <label htmlFor={id} className="flex flex-col">
        <span className="text-sm text-muted-foreground">{label}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </label>
      <input
        id={id}
        type="datetime-local"
        value={toJakartaInputValue(value)}
        onChange={(event) => {
          if (event.currentTarget.value) onChange(fromJakartaInputValue(event.currentTarget.value))
        }}
        className="h-10 rounded-md border border-input bg-surface px-2 text-sm font-bold outline-none focus-visible:border-primary"
      />
    </div>
  )
}
