import { useSuspenseQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { EmptyState, TransactionList } from '@/components/common'
import { FormInput, FormSelect } from '@/components/common/forms'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { icons } from '@/constants/icons'
import { isCategoryInDanger } from '@/lib/budget'
import { cn } from '@/lib/cn'
import { formatJakartaDayMonth, formatPeriod } from '@/lib/date'
import { formatRupiah } from '@/lib/money'
import { useArchiveCategory } from '../hooks/use-archive-category'
import { useEditCategoryForm } from '../hooks/use-edit-category-form'
import { categoryDetailQueryOptions } from '../queries'
import type { CategoryDetail } from '../types'
import { BudgetHeader } from './budget-header'

const InfoIcon = icons.info

const KIND_LABEL = { fixed: 'Pengeluaran utama', flexible: 'Pengeluaran sekunder', saving: 'Tabungan' } as const

const KIND_OPTIONS = [
  { value: 'fixed', label: 'Utama' },
  { value: 'flexible', label: 'Sekunder' },
]

/** Detail satu pos: sisa siklus itu, ubah/hapus anggaran, daftar pengeluarannya. */
export function CategoryDetailScreen({
  cycleId,
  categoryId,
  isCurrent,
}: {
  cycleId: string
  categoryId: string
  isCurrent: boolean
}) {
  const { data } = useSuspenseQuery(categoryDetailQueryOptions(cycleId, categoryId))
  const [editing, setEditing] = useState(false)
  const saving = data.kind === 'saving'
  const danger = !saving && isCategoryInDanger(data)
  const ratio = data.budget > 0 ? Math.min(1, data.spent / data.budget) : 1
  const { archive, isArchiving, archiveError } = useArchiveCategory(data)

  function handleDelete() {
    if (window.confirm(`Hapus pos ${data.name}? Pos ini nggak muncul lagi di anggaran. Transaksinya tetap ada.`)) archive()
  }

  return (
    <div className="flex flex-col gap-3.5 py-6">
      <BudgetHeader title={data.name} subtitle={KIND_LABEL[data.kind]} />

      <p className="flex items-start gap-2.5 rounded-md bg-primary-subtle px-4 py-3 text-sm text-primary">
        <InfoIcon size={18} aria-hidden className="mt-0.5 shrink-0" />
        <span>
          Anggaran {data.name} buat periode <strong>{formatPeriod(data.cycle.startsOn, data.cycle.endsOn)}</strong>
        </span>
      </p>

      <section className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
        <p className="text-sm font-semibold text-muted-foreground">{data.remaining < 0 ? (saving ? 'Lebih' : 'Lewat') : saving ? 'Kurang' : 'Sisa'}</p>
        <p className={cn('text-3xl font-extrabold tracking-display tabular-nums', danger && 'text-danger')}>
          {formatRupiah(Math.abs(data.remaining))}
        </p>
        <div className="h-1.5 overflow-hidden rounded-full bg-track">
          <div className={cn('h-full rounded-full', saving ? 'bg-success' : danger ? 'bg-danger' : 'bg-primary')} style={{ width: `${ratio * 100}%` }} />
        </div>
        <p className="text-sm text-muted-foreground tabular-nums">
          {saving ? 'Terkumpul' : 'Terpakai'} {formatRupiah(data.spent)} dari {formatRupiah(data.budget)}
        </p>
      </section>

      <div className="flex gap-2">
        <Button variant="outline" className="h-11 flex-1 font-bold" onClick={() => setEditing(true)}>
          Ubah pos
        </Button>
        {isCurrent && (
          <Button variant="destructive" className="h-11 flex-1 font-bold" disabled={isArchiving} onClick={handleDelete}>
            {isArchiving ? 'Menghapus…' : 'Hapus pos'}
          </Button>
        )}
      </div>
      {archiveError && (
        <p role="alert" className="text-sm font-bold text-danger">
          {archiveError.message}
        </p>
      )}
      {editing && <EditCategorySheet data={data} isCurrent={isCurrent} onClose={() => setEditing(false)} />}

      <h2 className="px-1 text-xs font-bold tracking-wide text-muted-foreground uppercase">
        Transaksi · {data.transactions.length}
      </h2>
      {data.transactions.length === 0 ? (
        <EmptyState title={saving ? 'Belum ada setoran' : 'Belum ada pengeluaran'}>
          {saving ? 'Pindah ke rekening tabungan dengan pos ini bakal muncul di sini.' : 'Pengeluaran di pos ini bakal muncul di sini.'}
        </EmptyState>
      ) : (
        <TransactionList
          items={data.transactions.map((t) => ({
            id: t.id,
            type: saving ? 'transfer' : 'expense',
            direction: saving ? 'in' : null,
            title: t.title,
            subtitle: formatJakartaDayMonth(t.occurredAt),
            badge: t.walletName,
            amount: t.amount,
          }))}
        />
      )}
    </div>
  )
}

/** Ubah nama, jenis, dan nominal pos di periode ini. Rencana periode depan diatur lewat Periode → Rencana. */
function EditCategorySheet({ data, isCurrent, onClose }: { data: CategoryDetail; isCurrent: boolean; onClose: () => void }) {
  const { form, canChangeKind, submit, isPending, error } = useEditCategoryForm(data, isCurrent)

  return (
    <Sheet label={`Ubah pos ${data.name}`} onClose={onClose} header={<h2 className="text-xl font-extrabold">Ubah pos</h2>}>
      {(close) => (
        <FormProvider {...form}>
          <form onSubmit={submit(close)} className="flex flex-col gap-3.5">
            <div className="flex flex-col divide-y divide-border rounded-[14px] border border-border bg-surface">
              <FormInput name="name" label="Nama pos" required maxLength={40} />
              {canChangeKind && <FormSelect name="kind" label="Jenis" options={KIND_OPTIONS} />}
              <FormInput name="amount" label="Anggaran" rupiah placeholder="0" />
            </div>
            {error && (
              <p role="alert" className="text-sm font-bold text-danger">
                {error.message}
              </p>
            )}
            <Button type="submit" size="lg" disabled={isPending} className="h-12 text-base font-bold">
              {isPending ? 'Menyimpan…' : 'Simpan'}
            </Button>
          </form>
        </FormProvider>
      )}
    </Sheet>
  )
}
