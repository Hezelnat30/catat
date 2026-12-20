import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useId, useState } from 'react'
import { Controller, useFormContext } from 'react-hook-form'
import { Field, FieldGroup, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { icons } from '@/constants/icons'
import { createCategory } from '@/features/categories/server/create-category'
import { cn } from '@/lib/cn'
import { isCategoryInDanger, type CategorySpend } from '@/lib/budget'
import { formatRupiah } from '@/lib/money'
import { invalidateMoneyQueries } from '@/lib/query'

const NextIcon = icons.next
const SearchIcon = icons.search

type CategoryFieldProps = {
  /** Field berisi id pos (string | null). */
  name: string
  label: string
  hint?: string
  options: CategorySpend[]
  /** Efek samping setelah pos dipilih (mis. rekening ikut default pos). */
  onValueChange?: (categoryId: string) => void
}

/** Baris "Pos ›" yang membuka sheet Pilih pos (PRD bagian 9.3), terhubung ke `useForm` lewat `useFormContext`. */
export function CategoryField({ name, label, hint, options, onValueChange }: CategoryFieldProps) {
  const { control } = useFormContext()
  const [open, setOpen] = useState(false)
  const buttonId = useId()
  const labelId = `${buttonId}-label`
  const valueId = `${buttonId}-value`
  const hintId = `${buttonId}-hint`

  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => {
        const selected = options.find((o) => o.categoryId === field.value)
        return (
          <>
            <Field orientation="horizontal">
              <FieldGroup>
                <FieldLabel id={labelId} htmlFor={buttonId}>
                  {label}
                </FieldLabel>
                {hint && <FieldDescription id={hintId}>{hint}</FieldDescription>}
              </FieldGroup>
              <button
                id={buttonId}
                ref={field.ref}
                type="button"
                onClick={() => setOpen(true)}
                aria-labelledby={`${labelId} ${valueId}`}
                aria-describedby={hint ? hintId : undefined}
                aria-haspopup="dialog"
                className={cn(
                  'flex min-h-11 min-w-0 flex-1 cursor-pointer items-center justify-end gap-1 text-base font-bold',
                  !selected && 'text-muted-foreground',
                )}
              >
                <span id={valueId} className="truncate">
                  {selected?.name ?? 'Pilih pos'}
                </span>
                <NextIcon size={18} aria-hidden className="shrink-0 text-muted-foreground" />
              </button>
            </Field>
            {open && (
              <CategoryPickerSheet
                options={options}
                onClose={() => {
                  setOpen(false)
                  field.onBlur()
                }}
                onPick={(id) => {
                  field.onChange(id)
                  onValueChange?.(id)
                  setOpen(false)
                }}
              />
            )}
          </>
        )
      }}
    />
  )
}

function CategoryPickerSheet({
  options,
  onClose,
  onPick,
}: {
  options: CategorySpend[]
  onClose: () => void
  onPick: (categoryId: string) => void
}) {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const create = useMutation({
    mutationFn: (name: string) => createCategory({ data: name }),
    onSuccess: async (id) => {
      await invalidateMoneyQueries(queryClient)
      onPick(id)
    },
  })

  const term = search.trim().toLowerCase()
  const filtered = [...options]
    .sort((a, b) => a.name.localeCompare(b.name, 'id'))
    .filter((o) => !term || o.name.toLowerCase().includes(term))

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = String(new FormData(event.currentTarget).get('name') ?? '')
    if (name.trim()) create.mutate(name)
  }

  return (
    <Sheet
      label="Pilih pos"
      onClose={onClose}
      header={(close) => (
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold">Pilih pos</h2>
          <button type="button" onClick={close} className="min-h-11 cursor-pointer text-base font-semibold">
            Batal
          </button>
        </div>
      )}
    >
      <label className="flex h-11.5 items-center gap-2.5 rounded-md border border-input bg-surface px-3.5">
        <SearchIcon size={18} aria-hidden className="text-muted-foreground" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Cari pos"
          placeholder="Cari pos…"
          className="min-w-0 flex-1 bg-transparent text-base font-medium outline-none"
        />
      </label>

      <h3 className="mx-1 mt-1 text-xs font-bold tracking-[0.06em] text-muted-foreground uppercase">Semua pos</h3>
      {filtered.length > 0 ? (
        <ul className="m-0 flex list-none flex-col rounded-[14px] border border-border bg-surface p-0">
          {filtered.map((option) => (
            <li key={option.categoryId} className="border-b border-border last:border-b-0">
              <button
                type="button"
                onClick={() => onPick(option.categoryId)}
                className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 px-4 text-left"
              >
                <span className="text-base font-semibold">{option.name}</span>
                {isCategoryInDanger(option) && option.budget > 0 ? (
                  <span className="rounded-full bg-danger px-2 py-0.5 text-xs font-bold text-on-brand">
                    {option.remaining < 0 ? `lewat ${formatRupiah(-option.remaining)}` : formatRupiah(option.remaining)}
                  </span>
                ) : (
                  <span className="text-sm text-muted-foreground">
                    {option.budget > 0 ? formatRupiah(option.remaining) : 'tanpa anggaran'}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-1 text-sm text-muted-foreground">Pos “{search}” belum ada.</p>
      )}

      {creating ? (
        <form onSubmit={handleCreate} className="flex gap-2">
          <input
            name="name"
            defaultValue={search}
            required
            maxLength={40}
            aria-label="Nama pos baru"
            placeholder="Nama pos baru"
            className="h-11 min-w-0 flex-1 rounded-md border border-input bg-surface px-3 text-base font-semibold outline-none focus-visible:border-primary"
          />
          <button
            type="submit"
            disabled={create.isPending}
            className="h-11 cursor-pointer rounded-md bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-60"
          >
            {create.isPending ? 'Menyimpan…' : 'Buat'}
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="h-10 w-fit cursor-pointer px-1 text-sm font-bold"
        >
          + Buat pos baru
        </button>
      )}
      {create.error && (
        <p role="alert" className="text-sm font-bold text-danger">
          {create.error.message}
        </p>
      )}
    </Sheet>
  )
}
