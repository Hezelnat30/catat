import type { ComponentProps } from 'react'
import { icons } from '@/constants/icons'
import { cn } from '@/lib/cn'

const ExpandIcon = icons.expand

/**
 * `<select>` native (picker iOS tetap dipakai) dengan satu chevron. Panah browser disembunyikan;
 * chevron berputar ke atas selama select fokus/terbuka.
 */
export function Select({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <span className="group relative inline-flex w-fit">
      <select
        className={cn(
          'h-8 cursor-pointer appearance-none rounded-md border border-input bg-background pr-7 pl-2.5 text-xs font-semibold outline-none focus-visible:border-primary',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ExpandIcon
        size={14}
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground transition-transform duration-200 group-focus-within:rotate-180 motion-reduce:transition-none"
      />
    </span>
  )
}
