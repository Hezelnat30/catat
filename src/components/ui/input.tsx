import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

function Input({ className, type = 'text', ...props }: ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'h-11 w-full min-w-0 rounded-md border border-input bg-surface px-3 text-base font-medium text-foreground outline-none',
        'placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/30',
        'disabled:cursor-not-allowed disabled:text-disabled-foreground aria-invalid:border-danger',
        className,
      )}
      {...props}
    />
  )
}

export { Input }
