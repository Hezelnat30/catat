import { Popover as PopoverPrimitive } from '@base-ui/react/popover'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

function Popover(props: PopoverPrimitive.Root.Props) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />
}

function PopoverTrigger(props: PopoverPrimitive.Trigger.Props) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
}

type PopoverContentProps = PopoverPrimitive.Popup.Props &
  Pick<ComponentProps<typeof PopoverPrimitive.Positioner>, 'side' | 'sideOffset' | 'align' | 'alignOffset'>

/**
 * Panel mengambang di atas konten (portal ke body). z-index di atas Sheet (z-50) supaya bisa
 * dipakai di dalam drawer. Positioner otomatis membalik ke atas kalau ruang bawah nggak cukup.
 */
function PopoverContent({ className, side = 'bottom', sideOffset = 6, align = 'end', alignOffset = 0, ...props }: PopoverContentProps) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Positioner
        side={side}
        sideOffset={sideOffset}
        align={align}
        alignOffset={alignOffset}
        collisionPadding={12}
        className="z-[60]"
      >
        <PopoverPrimitive.Popup
          data-slot="popover-content"
          className={cn(
            'origin-(--transform-origin) rounded-lg border border-border bg-surface p-2 shadow-[0_8px_32px_rgba(27,27,34,0.18)] outline-none',
            'transition-[opacity,transform] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 motion-reduce:transition-none',
            className,
          )}
          {...props}
        />
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  )
}

export { Popover, PopoverContent, PopoverTrigger }
