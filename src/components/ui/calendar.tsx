import type { ComponentProps } from 'react'
import { type ChevronProps, DayPicker } from 'react-day-picker'
import { id as localeId } from 'react-day-picker/locale'
import { icons } from '@/constants/icons'
import { cn } from '@/lib/cn'

const PrevIcon = icons.back
const NextIcon = icons.next
const ExpandIcon = icons.expand

function Chevron({ orientation, className }: ChevronProps) {
  const Icon = orientation === 'left' ? PrevIcon : orientation === 'right' ? NextIcon : ExpandIcon
  return <Icon size={20} aria-hidden className={className} />
}

/**
 * Kalender bulanan (react-day-picker), bahasa Indonesia, minggu mulai Senin. Sel hari 44px
 * (target tap iPhone); navigasi keyboard & label pembaca layar dari library.
 */
function Calendar({ className, classNames, showOutsideDays = true, ...props }: ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      locale={localeId}
      weekStartsOn={1}
      showOutsideDays={showOutsideDays}
      className={cn('p-1', className)}
      classNames={{
        months: 'relative flex flex-col',
        month: 'flex flex-col gap-2',
        nav: 'absolute inset-x-0 top-0 flex items-center justify-between',
        button_previous:
          'flex size-11 cursor-pointer items-center justify-center rounded-full hover:bg-muted disabled:cursor-default disabled:text-disabled-foreground',
        button_next:
          'flex size-11 cursor-pointer items-center justify-center rounded-full hover:bg-muted disabled:cursor-default disabled:text-disabled-foreground',
        month_caption: 'flex h-11 items-center justify-center',
        caption_label: 'text-base font-bold capitalize',
        month_grid: 'border-collapse',
        weekdays: 'flex',
        weekday: 'w-11 text-xs font-semibold text-muted-foreground',
        week: 'flex',
        day: 'size-11 p-0.5 text-center',
        day_button:
          'flex size-full cursor-pointer items-center justify-center rounded-full text-base font-semibold tabular-nums outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-primary/40',
        today: 'text-primary [&>button]:font-extrabold',
        selected: '[&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary',
        outside: 'text-disabled-foreground',
        disabled: 'text-disabled-foreground [&>button]:cursor-default [&>button]:hover:bg-transparent',
        hidden: 'invisible',
        ...classNames,
      }}
      components={{ Chevron }}
      {...props}
    />
  )
}

export { Calendar }
