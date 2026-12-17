import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

function Label({ className, ...props }: ComponentProps<'label'>) {
  return (
    <label
      data-slot="label"
      className={cn('text-sm font-bold text-foreground', className)}
      {...props}
    />
  )
}

export { Label }
