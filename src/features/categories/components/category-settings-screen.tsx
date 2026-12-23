import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { PageHeader } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { Sheet } from '@/components/ui/sheet'
import { showToast } from '@/components/ui/toast'
import { icons } from '@/constants/icons'
import { queryKeys } from '@/constants/query-keys'
import { invalidateMoneyQueries } from '@/lib/query'
import { categorySettingsQueryOptions } from '../queries'
import { reorderCategories, updateCategorySettings } from '../server/category-settings'
import type { CategorySettingsData, CategorySettingsItem } from '../types'

const UpIcon = icons.moveUp
const DownIcon = icons.moveDown
const NextIcon = icons.next

const KIND_LABEL = { fixed: 'Utama', flexible: 'Sekunder', saving: 'Tabungan' } as const
const DAYS = Array.from({ length: 31 }, (_, i) => i + 1)

/** Tukar item `index` dengan tetangganya (`delta` = -1 naik, 1 turun). */
function swap<T>(list: T[], index: number, delta: -1 | 1): T[] {
  const current = list[index]
  const neighbor = list[index + delta]
  if (current === undefined || neighbor === undefined) return list
  const next = [...list]
  next[index] = neighbor
  next[index + delta] = current
  return next
}

/** Rekening default (dipilih otomatis di Tambah) + tanggal jatuh tempo pos Utama. */
function CategorySheet({
  category,
  wallets,
  cycleId,
  onClose,
}: {
  category: CategorySettingsItem
  wallets: CategorySettingsData['wallets']
  cycleId: string
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const save = useMutation({
    mutationFn: (input: { defaultWalletId: string | null; dueDay: number | null }) =>
      updateCategorySettings({ data: { categoryId: category.id, ...input } }),
    onSuccess: async () => {
      await invalidateMoneyQueries(queryClient)
      showToast({ title: `Pos ${category.name} disimpan` })
    },
  })

  return (
    <Sheet
      label={`Atur ${category.name}`}
      onClose={onClose}
      header={
        <div>
          <h2 className="text-xl font-extrabold">{category.name}</h2>
          <p className="text-sm text-muted-foreground">Pos {KIND_LABEL[category.kind].toLowerCase()}</p>
        </div>
      }
    >
      {(close) => {
        function onSubmit(event: FormEvent<HTMLFormElement>) {
          event.preventDefault()
          const form = new FormData(event.currentTarget)
          const wallet = String(form.get('wallet') ?? '')
          const due = Number(form.get('due') ?? 0)
          save.mutate({ defaultWalletId: wallet || null, dueDay: due || null }, { onSuccess: close })
        }

        return (
          <form onSubmit={onSubmit} className="flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="category-wallet" className="text-sm text-muted-foreground">
                Rekening default
              </label>
              <Select id="category-wallet" name="wallet" defaultValue={category.defaultWalletId ?? ''} className="h-11 min-w-36 text-sm">
                <option value="">Nggak ada</option>
                {wallets.map((wallet) => (
                  <option key={wallet.id} value={wallet.id}>
                    {wallet.name}
                  </option>
                ))}
              </Select>
            </div>
            {category.kind === 'fixed' && (
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="category-due" className="text-sm text-muted-foreground">
                  Jatuh tempo tiap tanggal
                </label>
                <Select id="category-due" name="due" defaultValue={String(category.dueDay ?? '')} className="h-11 min-w-36 text-sm">
                  <option value="">Nggak ada</option>
                  {DAYS.map((day) => (
                    <option key={day} value={day}>
                      {day}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <p className="text-sm text-muted-foreground">
              Nama, jenis, dan anggaran diubah dari{' '}
              <Link
                to="/budget/$categoryId"
                params={{ categoryId: category.id }}
                search={{ cycle: cycleId }}
                className="font-bold text-primary"
              >
                detail pos di Anggaran
              </Link>
              .
            </p>
            {save.error && (
              <p role="alert" className="text-sm font-bold text-danger">
                {save.error.message}
              </p>
            )}
            <Button type="submit" size="lg" disabled={save.isPending} className="h-12 text-base font-bold">
              {save.isPending ? 'Menyimpan…' : 'Simpan'}
            </Button>
          </form>
        )
      }}
    </Sheet>
  )
}

/** Pengaturan → Pos: urutan (naik/turun), rekening default, jatuh tempo. */
export function CategorySettingsScreen({ cycleId }: { cycleId: string }) {
  const { data } = useSuspenseQuery(categorySettingsQueryOptions())
  const queryClient = useQueryClient()
  const [editingId, setEditingId] = useState<string | null>(null)
  const editing = data.categories.find((c) => c.id === editingId) ?? null
  const walletName = new Map(data.wallets.map((w) => [w.id, w.name]))

  const reorder = useMutation({
    mutationFn: (categories: CategorySettingsItem[]) => reorderCategories({ data: categories.map((c) => c.id) }),
    // Optimistic: urutan langsung pindah, balik ke data server kalau gagal.
    onMutate: async (categories) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.categorySettings })
      const previous = queryClient.getQueryData<CategorySettingsData>(queryKeys.categorySettings)
      queryClient.setQueryData<CategorySettingsData>(queryKeys.categorySettings, (old) => (old ? { ...old, categories } : old))
      return { previous }
    },
    onError: (error, _, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.categorySettings, context.previous)
      showToast({ title: 'Urutan gagal disimpan', description: error.message })
    },
    onSettled: () => invalidateMoneyQueries(queryClient),
  })

  function onMove(index: number, delta: -1 | 1) {
    reorder.mutate(swap(data.categories, index, delta))
  }

  return (
    <div className="flex flex-col gap-4 py-6">
      <PageHeader title="Pos anggaran" subtitle="Urutan, rekening default, jatuh tempo" back={{ to: '/settings', label: 'Pengaturan' }} />
      <p className="px-1 text-sm text-muted-foreground">
        Urutan ini dipakai di Beranda, Anggaran, dan pilihan pos. Tambah atau hapus pos dari Anggaran.
      </p>
      <ol className="m-0 flex list-none flex-col rounded-lg border border-border bg-surface p-0">
        {data.categories.map((category, index) => {
          const details = [
            KIND_LABEL[category.kind],
            category.defaultWalletId ? walletName.get(category.defaultWalletId) : null,
            category.dueDay ? `tgl ${category.dueDay}` : null,
          ].filter(Boolean)
          return (
            <li key={category.id} className="flex min-h-15 items-center gap-1 border-b border-border pr-1 last:border-b-0">
              <button
                type="button"
                onClick={() => setEditingId(category.id)}
                className="flex min-h-15 min-w-0 flex-1 cursor-pointer items-center gap-2 pl-4 text-left"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-base font-bold">{category.name}</span>
                  <span className="truncate text-sm text-muted-foreground">{details.join(' · ')}</span>
                </span>
                <NextIcon size={18} aria-hidden className="shrink-0 text-muted-foreground" />
              </button>
              <button
                type="button"
                aria-label={`Naikkan ${category.name}`}
                disabled={index === 0 || reorder.isPending}
                onClick={() => onMove(index, -1)}
                className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground disabled:cursor-default disabled:text-disabled-foreground"
              >
                <UpIcon size={20} aria-hidden />
              </button>
              <button
                type="button"
                aria-label={`Turunkan ${category.name}`}
                disabled={index === data.categories.length - 1 || reorder.isPending}
                onClick={() => onMove(index, 1)}
                className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground disabled:cursor-default disabled:text-disabled-foreground"
              >
                <DownIcon size={20} aria-hidden />
              </button>
            </li>
          )
        })}
      </ol>
      {editing && (
        <CategorySheet
          key={editing.id}
          category={editing}
          wallets={data.wallets}
          cycleId={cycleId}
          onClose={() => setEditingId(null)}
        />
      )}
    </div>
  )
}
