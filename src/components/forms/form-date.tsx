import { useId, useState } from 'react'
import { Controller, type FieldPath, type FieldValues, useFormContext } from 'react-hook-form'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { icons } from '@/constants/icons'
import { formatRelativeDate, isoDateToLocalDate, localDateToIsoDate, toJakartaDate, withJakartaDate } from '@/lib/date'
import { FormRow } from './form-row'

const CalendarIcon = icons.payday

type FormDateProps<T extends FieldValues> = {
  /** Field berisi ISO lengkap (timestamptz). Yang dipilih cuma tanggalnya; jam aslinya dipertahankan. */
  name: FieldPath<T>
  label: string
  hint?: string
  /** Default: tanggal setelah hari ini nggak bisa dipilih. */
  allowFuture?: boolean
}

/**
 * Baris tanggal (tanpa jam), terhubung ke `useForm` lewat `useFormContext`: tombol
 * "Hari ini ⌄" yang membuka kalender di popover. Tanggal dihitung di zona Jakarta (batas siklus).
 */
export function FormDate<T extends FieldValues>({ name, label, hint, allowFuture = false }: FormDateProps<T>) {
  const { control } = useFormContext<T>()
  const [open, setOpen] = useState(false)
  const labelId = useId()
  const today = toJakartaDate()

  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => {
        const value = String(field.value)
        const selectedDate = toJakartaDate(new Date(value))
        const selected = isoDateToLocalDate(selectedDate)
        return (
          <FormRow labelId={labelId} label={label} hint={hint}>
            <Popover
              open={open}
              onOpenChange={(next) => {
                setOpen(next)
                if (!next) field.onBlur()
              }}
            >
              <PopoverTrigger
                ref={field.ref}
                aria-labelledby={`${labelId} ${labelId}-value`}
                className="flex h-11 cursor-pointer items-center gap-2 rounded-md px-1 text-base font-bold outline-none focus-visible:ring-3 focus-visible:ring-primary/40"
              >
                <span id={`${labelId}-value`}>{formatRelativeDate(selectedDate, today)}</span>
                <CalendarIcon size={18} aria-hidden className="text-muted-foreground" />
              </PopoverTrigger>
              <PopoverContent aria-label={`Pilih ${label.toLowerCase()}`}>
                <Calendar
                  mode="single"
                  required
                  selected={selected}
                  defaultMonth={selected}
                  disabled={allowFuture ? undefined : { after: isoDateToLocalDate(today) }}
                  endMonth={allowFuture ? undefined : isoDateToLocalDate(today)}
                  onSelect={(date) => {
                    if (!date) return
                    field.onChange(withJakartaDate(value, localDateToIsoDate(date)))
                    setOpen(false)
                  }}
                />
              </PopoverContent>
            </Popover>
          </FormRow>
        )
      }}
    />
  )
}
