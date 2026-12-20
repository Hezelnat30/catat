import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

type FieldProps = ComponentProps<'div'> & {
  /** `horizontal`: label kiri, kontrol kanan (baris di kartu form). `vertical`: label di atas kontrol. */
  orientation?: 'vertical' | 'horizontal'
}

/** Pembungkus satu field: label, kontrol, deskripsi, dan error. Nggak tahu soal library form. */
function Field({ orientation = 'vertical', className, ...props }: FieldProps) {
  return (
    <div
      role="group"
      data-slot="field"
      data-orientation={orientation}
      className={cn(
        orientation === 'horizontal' ? 'flex min-h-14 items-center justify-between gap-3 px-4' : 'flex flex-col gap-1.5',
        className,
      )}
      {...props}
    />
  )
}

/** Label + deskripsi ditumpuk di sisi kiri field horizontal. */
function FieldGroup({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="field-group" className={cn('flex shrink-0 flex-col', className)} {...props} />
}

function FieldLabel({ className, ...props }: ComponentProps<'label'>) {
  return <label data-slot="field-label" className={cn('text-sm text-muted-foreground', className)} {...props} />
}

function FieldDescription({ className, ...props }: ComponentProps<'p'>) {
  return <p data-slot="field-description" className={cn('text-xs text-muted-foreground', className)} {...props} />
}

function FieldError({ className, ...props }: ComponentProps<'p'>) {
  return <p role="alert" data-slot="field-error" className={cn('text-xs font-bold text-danger', className)} {...props} />
}

export { Field, FieldGroup, FieldDescription, FieldError, FieldLabel }
