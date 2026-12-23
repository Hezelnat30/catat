import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { CategoryField, FormDate, FormInput, WalletField } from '@/components/common/forms'
import { Button } from '@/components/ui/button'
import { showToast } from '@/components/ui/toast'
import { icons } from '@/constants/icons'
import { moneySummaryQueryOptions } from '@/features/cycle/queries'
import { isSpendingCategory } from '@/lib/budget'
import { formatJakartaShort } from '@/lib/date'
import { formatRupiah, formatSignedRupiah } from '@/lib/money'
import { invalidateMoneyQueries } from '@/lib/query'
import { transactionQueryOptions } from '../queries'
import { deleteTransaction, updateTransaction } from '../server/mutations'
import type { MoneySummary, TransactionDetail } from '../types'

const BackIcon = icons.back
const MemoryIcon = icons.merchantMemory
const NextIcon = icons.next

const TYPE_LABEL = { expense: 'Pengeluaran', income: 'Pemasukan', transfer: 'Transfer', adjustment: 'Penyesuaian saldo' } as const

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-3 px-4">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-base font-bold">{value}</span>
    </div>
  )
}

function useDeleteTransaction(id: string, toast: string) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  return useMutation({
    mutationFn: () => deleteTransaction({ data: id }),
    onSuccess: async () => {
      await navigate({ to: '/transactions' })
      await invalidateMoneyQueries(queryClient)
      showToast({ title: toast })
    },
  })
}

/** Penyesuaian saldo (dari Cocokkan saldo): nggak bisa diedit, cuma dihapus (= cocokkan diurungkan). */
function AdjustmentDetail({ tx, summary }: { tx: TransactionDetail; summary: MoneySummary }) {
  const remove = useDeleteTransaction(tx.id, 'Penyesuaian dihapus')
  const walletName = summary.wallets.find((w) => w.id === tx.walletId)?.name ?? '?'

  function handleDelete() {
    if (window.confirm('Hapus penyesuaian ini? Saldo balik seperti sebelum dicocokkan, riwayatnya jadi "Diurungkan".')) {
      remove.mutate()
    }
  }

  return (
    <div className="flex flex-col gap-4 py-6">
      <Link to="/transactions" className="-ml-1 flex min-h-11 w-fit items-center gap-1 text-base font-semibold text-primary">
        <BackIcon size={20} aria-hidden />
        Transaksi
      </Link>

      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-bold">Penyesuaian saldo</h1>
        <p className="text-4xl font-extrabold tracking-display text-muted-foreground tabular-nums">
          {formatSignedRupiah(tx.amount, tx.type, tx.direction)}
        </p>
        <span className="w-fit rounded-full bg-muted px-2.5 py-0.5 text-xs font-bold">Nggak masuk anggaran</span>
      </header>

      <div className="flex flex-col divide-y divide-border rounded-[14px] border border-border bg-surface">
        <Row label="Rekening" value={walletName} />
        <Row label="Waktu" value={formatJakartaShort(tx.occurredAt)} />
      </div>

      {tx.reconciliation && (
        <Link
          to="/wallets/$walletId/reconciliations"
          params={{ walletId: tx.reconciliation.walletId }}
          className="flex min-h-14 items-center justify-between gap-3 rounded-[14px] border border-border bg-surface px-4 py-3"
        >
          <span className="flex flex-col">
            <span className="text-sm text-muted-foreground">Dari cocokkan</span>
            <span className="text-base font-bold tabular-nums">
              {formatRupiah(tx.reconciliation.appBalance)} → {formatRupiah(tx.reconciliation.actualBalance)}
            </span>
          </span>
          <NextIcon size={18} aria-hidden className="shrink-0 text-muted-foreground" />
        </Link>
      )}

      <p className="px-1 text-sm text-muted-foreground">
        Dibuat dari Cocokkan saldo buat selisih yang nggak ketahuan asalnya. Nggak motong pos mana pun.
      </p>

      {remove.error && (
        <p role="alert" className="text-sm font-bold text-danger">
          {remove.error.message}
        </p>
      )}

      <Button
        variant="outline"
        size="lg"
        disabled={remove.isPending}
        onClick={handleDelete}
        className="h-12 border-danger text-base font-bold text-danger"
      >
        {remove.isPending ? 'Menghapus…' : 'Hapus penyesuaian'}
      </Button>
    </div>
  )
}

type DetailValues = { amount: number; categoryId: string | null; walletId: string; occurredAt: string; note: string }

function DetailForm({ tx, summary }: { tx: TransactionDetail; summary: MoneySummary }) {
  const queryClient = useQueryClient()
  const form = useForm<DetailValues>({
    defaultValues: { amount: tx.amount, categoryId: tx.categoryId, walletId: tx.walletId ?? '', occurredAt: tx.occurredAt, note: tx.note ?? '' },
  })
  const { control, handleSubmit, reset, formState } = form
  const amount = useWatch({ control, name: 'amount' })

  const walletName = (id: string | null) => summary.wallets.find((w) => w.id === id)?.name ?? '?'
  const editable = tx.type !== 'transfer'
  const canSave = formState.isDirty && amount > 0

  const update = useMutation({
    mutationFn: (values: DetailValues) => updateTransaction({ data: { id: tx.id, ...values } }),
    onSuccess: async (_, values) => {
      // Nilai tersimpan jadi patokan baru, tombol Simpan kembali nonaktif.
      reset(values)
      await invalidateMoneyQueries(queryClient)
      showToast({ title: 'Perubahan tersimpan' })
    },
  })

  const remove = useDeleteTransaction(tx.id, 'Transaksi dihapus')

  function handleDelete() {
    if (window.confirm('Hapus transaksi ini? Saldo dan sisa pos balik seperti sebelumnya.')) remove.mutate()
  }

  return (
    <div className="flex flex-col gap-4 py-6">
      <Link to="/transactions" className="-ml-1 flex min-h-11 w-fit items-center gap-1 text-base font-semibold text-primary">
        <BackIcon size={20} aria-hidden />
        Transaksi
      </Link>

      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-bold">{tx.merchant ?? tx.note ?? TYPE_LABEL[tx.type]}</h1>
        <p className="text-4xl font-extrabold tracking-display tabular-nums">
          {formatSignedRupiah(editable ? amount || 0 : tx.amount, tx.type)}
        </p>
        <p className="text-sm text-muted-foreground">{TYPE_LABEL[tx.type]}</p>
      </header>

      <div className="flex flex-col divide-y divide-border rounded-[14px] border border-border bg-surface">
        {tx.type === 'transfer' ? (
          <>
            <Row label="Dari" value={walletName(tx.fromWalletId)} />
            <Row label="Ke" value={walletName(tx.toWalletId)} />
            <Row label="Waktu" value={formatJakartaShort(tx.occurredAt)} />
            {tx.note && (
              <div className="flex flex-col gap-1 px-4 py-3">
                <span className="text-sm text-muted-foreground">Catatan</span>
                <p className="text-sm font-semibold">{tx.note}</p>
              </div>
            )}
          </>
        ) : (
          <FormProvider {...form}>
            <form
              id="transaction-detail-form"
              onSubmit={handleSubmit((values) => {
                if (canSave && !update.isPending) update.mutate(values)
              })}
              className="flex flex-col divide-y divide-border"
            >
              <FormInput name="amount" label="Nominal" rupiah enterKeyHint="done" />
              {tx.type === 'expense' && (
                <CategoryField name="categoryId" label="Pos" options={summary.spend.filter(isSpendingCategory)} />
              )}
              <WalletField name="walletId" label={tx.type === 'income' ? 'Ke' : 'Dari'} wallets={summary.wallets} />
              <FormDate name="occurredAt" label="Tanggal" />
              <FormInput name="note" label="Catatan" placeholder="Opsional" maxLength={240} />
            </form>
          </FormProvider>
        )}
      </div>

      {tx.merchantRule && (
        <section aria-label="Ingatan merchant" className="flex items-start gap-3 rounded-[14px] bg-primary-subtle px-4 py-3">
          <MemoryIcon size={20} aria-hidden className="mt-0.5 shrink-0" />
          <p className="text-sm">
            <strong>{tx.merchant}</strong> selalu diisi {tx.merchantRule.categoryName} · {tx.merchantRule.walletName}. Udah
            dikonfirmasi {tx.merchantRule.confirmCount}×.
          </p>
        </section>
      )}

      {(update.error || remove.error) && (
        <p role="alert" className="text-sm font-bold text-danger">
          {(update.error ?? remove.error)?.message}
        </p>
      )}

      <div className="flex gap-2.5">
        <Button
          variant="outline"
          size="lg"
          disabled={remove.isPending}
          onClick={handleDelete}
          className="h-12 flex-1 border-danger text-base font-bold text-danger"
        >
          {remove.isPending ? 'Menghapus…' : 'Hapus'}
        </Button>
        {editable && (
          <Button
            type="submit"
            form="transaction-detail-form"
            size="lg"
            disabled={!canSave || update.isPending}
            className="h-12 flex-2 text-base font-bold"
          >
            {update.isPending ? 'Menyimpan…' : 'Simpan perubahan'}
          </Button>
        )}
      </div>
    </div>
  )
}

export function TransactionDetailScreen({ transactionId, cycleId }: { transactionId: string; cycleId: string }) {
  const { data: tx } = useSuspenseQuery(transactionQueryOptions(transactionId))
  const { data: summary } = useSuspenseQuery(moneySummaryQueryOptions(cycleId))
  if (tx.type === 'adjustment') return <AdjustmentDetail key={tx.id} tx={tx} summary={summary} />
  return <DetailForm key={tx.id} tx={tx} summary={summary} />
}
