import { EmptyState } from '@/components/common'
import { RupiahInput } from '@/components/common/forms'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet } from '@/components/ui/sheet'
import { showToast } from '@/components/ui/toast'
import { icons } from '@/constants/icons'
import { isCategoryInDanger } from '@/lib/budget'
import { cn } from '@/lib/cn'
import { formatJakartaShort, formatPeriod } from '@/lib/date'
import { formatRupiah, parseRupiahInput } from '@/lib/money'
import { invalidateMoneyQueries } from '@/lib/query'
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { categoryDetailQueryOptions } from '../queries'
import { archiveCategory, updateCategoryAndBudget } from '../server/mutations'
import type { CategoryDetail } from '../types'
import { BudgetHeader } from './budget-header'

const InfoIcon = icons.info

const KIND_LABEL = { fixed: 'Pengeluaran utama', flexible: 'Pengeluaran sekunder', saving: 'Tabungan' } as const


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
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const saving = data.kind === 'saving'
  const danger = !saving && isCategoryInDanger(data)
  const ratio = data.budget > 0 ? Math.min(1, data.spent / data.budget) : 1


  const remove = useMutation({
    mutationFn: () => archiveCategory({ data: categoryId }),
    onSuccess: async () => {
      await invalidateMoneyQueries(queryClient)
      showToast({ title: `Pos ${data.name} dihapus`, description: 'Transaksinya tetap ada.' })
      navigate({ to: '/budget' })
    },
  })

  function handleDelete() {
    if (window.confirm(`Hapus pos ${data.name}? Pos ini nggak muncul lagi di anggaran. Transaksinya tetap ada.`)) remove.mutate()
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
          Ubah anggaran
        </Button>
        {isCurrent && (
          <Button variant="destructive" className="h-11 flex-1 font-bold" disabled={remove.isPending} onClick={handleDelete}>
            {remove.isPending ? 'Menghapus…' : 'Hapus pos'}
          </Button>
        )}
      </div>
      {remove.error && (
        <p role="alert" className="text-sm font-bold text-danger">
          {remove.error.message}
        </p>
      )}
      {editing && <EditBudgetSheet data={data} isCurrent={isCurrent} onClose={() => setEditing(false)} />}

      <h2 className="px-1 text-xs font-bold tracking-wide text-muted-foreground uppercase">
        Transaksi · {data.transactions.length}
      </h2>
      {data.transactions.length === 0 ? (
        <EmptyState title={saving ? 'Belum ada setoran' : 'Belum ada pengeluaran'}>
          {saving ? 'Pindah ke rekening tabungan dengan pos ini bakal muncul di sini.' : 'Pengeluaran di pos ini bakal muncul di sini.'}
        </EmptyState>
      ) : (
        <ul className="m-0 flex list-none flex-col rounded-[14px] border border-border bg-surface p-0">
          {data.transactions.map((t) => (
            <li key={t.id} className="border-b border-border last:border-b-0">
              <Link
                to="/transactions/$transactionId"
                params={{ transactionId: t.id }}
                className="flex min-h-16 items-center justify-between gap-3 px-4 py-2.5"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-base font-semibold">{t.title}</span>
                  <span className="truncate text-sm text-muted-foreground">
                    {t.walletName} · {formatJakartaShort(t.occurredAt)}
                  </span>
                </span>
                <span className={cn('shrink-0 text-base font-bold tabular-nums', saving && 'text-success')}>
                  {saving ? '+' : '−'}
                  {formatRupiah(t.amount)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Ubah nama pos dan nominal di periode ini. Rencana periode depan diatur lewat Periode → Rencana. */
function EditBudgetSheet({ data, isCurrent, onClose }: { data: CategoryDetail; isCurrent: boolean; onClose: () => void }) {
  const queryClient = useQueryClient()

  const save = useMutation({
    mutationFn: ({ name, amount }: { name: string; amount: number }) =>
      updateCategoryAndBudget({
        data: {
          cycleId: data.cycle.id,
          categoryId: data.categoryId,
          name,
          amount,
          forward: isCurrent && !data.planned,
        },
      }),
    onSuccess: async () => {
      await invalidateMoneyQueries(queryClient)
      showToast({ title: 'Perubahan tersimpan' })
    },
  })

  return (
    <Sheet label={`Ubah pos ${data.name}`} onClose={onClose} header={<h2 className="text-xl font-extrabold">Ubah pos</h2>}>
      {(close) => (
        <form
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault()
            const values = new FormData(event.currentTarget)
            const name = String(values.get('name') ?? '').trim()
            const amount = parseRupiahInput(String(values.get('amount') ?? ''))
            save.mutate({ name, amount }, { onSuccess: close })
          }}
          className="flex flex-col gap-3.5"
        >
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Nama pos
            <Input name="name" defaultValue={data.name} required maxLength={40} />
          </label>
          <label className="flex min-h-16 items-center justify-between gap-3 rounded-md border border-border bg-surface px-4">
            <span className="text-sm text-muted-foreground">Anggaran</span>
            <span className="flex items-center gap-1.5">
              <span className="text-sm text-muted-foreground">Rp</span>
              <RupiahInput name="amount" defaultValue={data.budget} placeholder="0" className="w-36" />
            </span>
          </label>

          {save.error && (
            <p role="alert" className="text-sm font-bold text-danger">
              {save.error.message}
            </p>
          )}
          <Button type="submit" size="lg" disabled={save.isPending} className="h-12 text-base font-bold">
            {save.isPending ? 'Menyimpan…' : 'Simpan'}
          </Button>
        </form>
      )}
    </Sheet>
  )
}
