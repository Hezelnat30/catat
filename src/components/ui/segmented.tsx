import { cn } from '@/lib/cn'

type SegmentedProps<T extends string> = {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  className?: string
}

/** Pilihan 2–3 opsi tetap (Keluar/Masuk, Pengeluaran/Transfer). Rekening pakai Select. */
export function Segmented<T extends string>({ label, options, value, onChange, className }: SegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className={cn('flex rounded-[10px] bg-muted p-0.75', className)}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            'h-9 flex-1 cursor-pointer rounded-lg px-3.5 text-sm',
            option.value === value ? 'bg-surface font-bold text-foreground' : 'font-medium text-muted-foreground',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
