import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

const VARIANT_CLASS = {
  default: 'bg-primary-subtle text-primary',
  solid: 'bg-primary text-on-brand',
  neutral: 'bg-muted text-foreground',
  warning: 'bg-warning-subtle text-foreground',
  danger: 'bg-danger text-on-brand',
} as const

type BadgeProps = ComponentProps<'span'> & { variant?: keyof typeof VARIANT_CLASS }

/** Label kecil berbentuk pil. Teks panjang dipotong; batasi lebarnya lewat `className`. */
export function Badge({ variant = 'default', className, ...props }: BadgeProps) {
  return (
    <span
      data-slot="badge"
      className={cn(
        'inline-block w-fit max-w-full truncate rounded-full px-2 py-0.5 text-xs font-bold',
        VARIANT_CLASS[variant],
        className,
      )}
      {...props}
    />
  )
}
