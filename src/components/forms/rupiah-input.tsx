import type { ComponentProps, FormEvent } from 'react'
import { cn } from '@/lib/cn'
import { formatRupiahInput, parseRupiahInput } from '@/lib/money'

type RupiahInputProps = Omit<ComponentProps<'input'>, 'defaultValue' | 'value' | 'onChange'> & {
  defaultValue?: number
}

function formatInPlace(event: FormEvent<HTMLInputElement>) {
  const input = event.currentTarget
  input.value = formatRupiahInput(parseRupiahInput(input.value))
}

/**
 * Input nominal tanpa state React: isinya dirapikan ke "4.200.000" tiap diketik, nilainya
 * dibaca saat submit dengan `parseRupiahInput(formData.get(name))`.
 */
export function RupiahInput({ className, defaultValue = 0, ...props }: RupiahInputProps) {
  return (
    <input
      inputMode="numeric"
      autoComplete="off"
      defaultValue={formatRupiahInput(defaultValue)}
      onInput={formatInPlace}
      className={cn(
        'h-11 min-w-0 rounded-md border border-input bg-surface px-3 text-right text-base font-bold tabular-nums outline-none',
        'placeholder:font-medium placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/30',
        className,
      )}
      {...props}
    />
  )
}
