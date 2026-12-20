import { useId, useState } from 'react'
import { Controller, useFormContext } from 'react-hook-form'
import { Calendar } from '@/components/ui/calendar'
import { Field, FieldGroup, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { icons } from '@/constants/icons'
import { formatRelativeDate, isoDateToLocalDate, localDateToIsoDate, toJakartaDate, withJakartaDate } from '@/lib/date'

const CalendarIcon = icons.payday

type FormDateProps = {
  /** Field berisi ISO lengkap (timestamptz). Yang dipilih cuma tanggalnya; jam aslinya dipertahankan. */
  name: string
  label: string
  hint?: string
  /** Default: tanggal setelah hari ini nggak bisa dipilih. */
  allowFuture?: boolean
}

/**
 * Baris tanggal (tanpa jam), terhubung ke `useForm` lewat `useFormContext`: tombol
 * "Hari ini ⌄" yang membuka kalender di popover. Tanggal dihitung di zona Jakarta (batas siklus).
 */
export function FormDate({ name, label, hint, allowFuture = false }: FormDateProps) {
  const { control } = useFormContext()
  const [open, setOpen] = useState(false)
  const triggerId = useId()
  const labelId = `${triggerId}-label`
  const valueId = `${triggerId}-value`
  const hintId = `${triggerId}-hint`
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
          <Field orientation="horizontal">
            <FieldGroup>
              <FieldLabel id={labelId} htmlFor={triggerId}>
                {label}
              </FieldLabel>
              {hint && <FieldDescription id={hintId}>{hint}</FieldDescription>}
            </FieldGroup>
            <Popover
              open={open}
              onOpenChange={(next) => {
                setOpen(next)
                if (!next) field.onBlur()
              }}
            >
              <PopoverTrigger
                id={triggerId}
                ref={field.ref}
                // Nama tombol = label + tanggal terpilih, mis. "Tanggal Hari ini".
                aria-labelledby={`${labelId} ${valueId}`}
                aria-describedby={hint ? hintId : undefined}
                className="flex h-11 cursor-pointer items-center gap-2 rounded-md px-1 text-base font-bold outline-none focus-visible:ring-3 focus-visible:ring-primary/40"
              >
                <span id={valueId}>{formatRelativeDate(selectedDate, today)}</span>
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
          </Field>
        )
      }}
    />
  )
}
