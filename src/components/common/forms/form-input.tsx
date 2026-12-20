import { type ComponentProps, useId } from 'react'
import { Controller, useFormContext } from 'react-hook-form'
import { Field, FieldGroup, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/cn'
import { formatRupiahInput, parseRupiahInput } from '@/lib/money'

/** Maksimal 12 digit (Rp999.999.999.999), sama dengan Numpad. */
const MAX_RUPIAH_DIGITS = 12

type FormInputProps = Omit<ComponentProps<'input'>, 'name' | 'value' | 'defaultValue' | 'onChange' | 'onBlur' | 'prefix'> & {
  name: string
  label: string
  hint?: string
  /** Teks tetap di depan nilai, mis. "Rp". */
  prefix?: string
  /** Nilai field berupa angka rupiah (number); tampil "4.200.000", keyboard angka, prefix "Rp". */
  rupiah?: boolean
  /** Efek samping setelah nilai berubah (mis. isi field lain). */
  onValueChange?: (value: string | number) => void
}

/**
 * Baris input di kartu form, terhubung ke `useForm` lewat `useFormContext` (wajib di dalam
 * `<FormProvider>`). Font 16px supaya Safari iPhone nggak auto-zoom saat fokus.
 */
export function FormInput({ name, label, hint, prefix, rupiah = false, onValueChange, id, className, ...props }: FormInputProps) {
  const { control } = useFormContext()
  const fallbackId = useId()
  const inputId = id ?? fallbackId
  const hintId = `${inputId}-hint`
  const shownPrefix = prefix ?? (rupiah ? 'Rp' : undefined)

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field orientation="horizontal">
          <FieldGroup>
            <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
            {hint && <FieldDescription id={hintId}>{hint}</FieldDescription>}
          </FieldGroup>
          <span className="flex min-w-0 flex-1 items-center justify-end gap-1">
            {shownPrefix && <span className="text-base font-semibold text-muted-foreground">{shownPrefix}</span>}
            <Input
              variant="plain"
              id={inputId}
              ref={field.ref}
              name={field.name}
              autoComplete="off"
              inputMode={rupiah ? 'numeric' : undefined}
              aria-describedby={hint ? hintId : undefined}
              aria-invalid={fieldState.invalid || undefined}
              value={rupiah ? formatRupiahInput(Number(field.value ?? 0)) : String(field.value ?? '')}
              onChange={(event) => {
                const raw = event.currentTarget.value
                const next = rupiah ? parseRupiahInput(raw.replace(/\D/g, '').slice(0, MAX_RUPIAH_DIGITS)) : raw
                field.onChange(next)
                onValueChange?.(next)
              }}
              onBlur={field.onBlur}
              className={cn(rupiah && 'tabular-nums', className)}
              {...props}
            />
          </span>
        </Field>
      )}
    />
  )
}
