import { cn } from '@/lib/cn'

type SwitchProps = {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  /** id label yang menjelaskan switch ini. */
  labelledBy: string
  disabled?: boolean
}

/** Toggle nyala/mati. Target tap 44px; lingkaran digeser, bukan teks. */
export function Switch({ checked, onCheckedChange, labelledBy, disabled }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className="flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span
        aria-hidden
        className={cn(
          'relative h-7 w-12 rounded-full transition-colors',
          checked ? 'bg-primary' : 'bg-muted-foreground/30',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 left-0.5 size-6 rounded-full bg-surface shadow-sm transition-transform',
            checked && 'translate-x-5',
          )}
        />
      </span>
    </button>
  )
}
