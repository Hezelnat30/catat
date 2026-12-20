import { type ComponentProps, useId } from 'react'
import { Controller, useFormContext } from 'react-hook-form'
import { Field, FieldGroup, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Select } from '@/components/ui/select'
import { cn } from '@/lib/cn'

export type FormSelectOption = { value: string; label: string; disabled?: boolean }

type FormSelectProps = Omit<ComponentProps<'select'>, 'name' | 'value' | 'defaultValue' | 'onChange' | 'onBlur' | 'children'> & {
  name: string
  label: string
  hint?: string
  options: FormSelectOption[]
  /** Opsi kosong yang nggak bisa dipilih ulang, tampil selama nilai kosong. */
  placeholder?: string
  onValueChange?: (value: string) => void
}

/**
 * Baris pilihan di kartu form, terhubung ke `useForm` lewat `useFormContext`. Tetap `<select>`
 * native: di iPhone muncul picker roda bawaan. Font 16px supaya Safari nggak auto-zoom.
 */
export function FormSelect({
  name,
  label,
  hint,
  options,
  placeholder = 'Pilih',
  onValueChange,
  id,
  className,
  ...props
}: FormSelectProps) {
  const { control } = useFormContext()
  const fallbackId = useId()
  const selectId = id ?? fallbackId
  const hintId = `${selectId}-hint`

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const value = String(field.value ?? '')
        return (
          <Field orientation="horizontal">
            <FieldGroup>
              <FieldLabel htmlFor={selectId}>{label}</FieldLabel>
              {hint && <FieldDescription id={hintId}>{hint}</FieldDescription>}
            </FieldGroup>
            <Select
              id={selectId}
              ref={field.ref}
              name={field.name}
              value={value}
              aria-describedby={hint ? hintId : undefined}
              aria-invalid={fieldState.invalid || undefined}
              onChange={(event) => {
                field.onChange(event.currentTarget.value)
                onValueChange?.(event.currentTarget.value)
              }}
              onBlur={field.onBlur}
              className={cn('h-11 min-w-28 text-base', className)}
              {...props}
            >
              {!value && (
                <option value="" disabled>
                  {placeholder}
                </option>
              )}
              {options.map((option) => (
                <option key={option.value} value={option.value} disabled={option.disabled}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
        )
      }}
    />
  )
}
