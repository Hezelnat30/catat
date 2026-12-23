import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

const inputVariants = cva(
  'h-11 w-full min-w-0 text-base text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:text-disabled-foreground',
  {
    variants: {
      variant: {
        /** Kotak input berdiri sendiri. */
        default:
          'rounded-md border border-input bg-surface px-3 font-medium focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/30 aria-invalid:border-danger',
        /** Tanpa kotak, rata kanan: untuk baris di dalam kartu form. */
        plain: 'flex-1 bg-transparent text-right font-bold placeholder:font-medium aria-invalid:text-danger',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)

function Input({ className, type = 'text', variant, ...props }: ComponentProps<'input'> & VariantProps<typeof inputVariants>) {
  return <input type={type} data-slot="input" className={cn(inputVariants({ variant }), className)} {...props} />
}

export { Input }
