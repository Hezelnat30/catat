import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { CategoryField, FormDate, FormInput } from '@/components/forms'
import { Button } from '@/components/ui/button'
import { icons } from '@/constants/icons'
import { moneySummaryQueryOptions } from '@/features/cycle/queries'
import { isSpendingCategory } from '@/lib/budget'
import { formatRupiah } from '@/lib/money'
import { walletDetailQueryOptions } from '../queries'
import { isBalanceChanged, useReconcile } from './use-reconcile'

const BackIcon = icons.back

export type ReconcileFormKind = 'expense' | 'income'

type ReconcileFormValues = { categoryId: string | null; occurredAt: string; note: string }

type Props = { walletId: string; cycleId: string; kind: ReconcileFormKind; actual: number }

/**
 * Cabang "lupa dicatat" Cocokkan saldo (PRD bagian 3.9 & 9.3): nominal = selisih dan rekening
 * terkunci. Saldo app diambil dari query, jadi kalau berubah selisihnya ikut dihitung ulang.
 */
export function ReconcileFormScreen({ walletId, cycleId, kind, actual }: Props) {
  const { data: wallet } = useSuspenseQuery(walletDetailQueryOptions(walletId, cycleId))
  const { data: summary } = useSuspenseQuery(moneySummaryQueryOptions(cycleId))
  const navigate = useNavigate()
  const form = useForm<ReconcileFormValues>({
    defaultValues: { categoryId: null, occurredAt: new Date().toISOString(), note: '' },
  })
  const categoryId = useWatch({ control: form.control, name: 'categoryId' })
  const save = useReconcile(wallet, () => navigate({ to: '/wallets/$walletId', params: { walletId } }))

  const diff = actual - wallet.balance
  const amount = Math.abs(diff)
  // Selisih harus searah dengan cabangnya (kurang = pengeluaran, lebih = pemasukan).
  const stillValid = kind === 'expense' ? diff < 0 : diff > 0
  const isExpense = kind === 'expense'
  const canSave = stillValid && (!isExpense || !!categoryId) && !save.isPending

  function submit(values: ReconcileFormValues) {
    if (!canSave) return
    save.mutate({
      actualBalance: actual,
      expectedAppBalance: wallet.balance,
      resolution: kind,
      categoryId: isExpense ? values.categoryId : null,
      occurredAt: values.occurredAt,
      note: values.note,
    })
  }

  return (
    <div className="flex flex-col gap-4 py-6">
      <header className="flex items-center justify-between">
        <Link
          to="/wallets/$walletId"
          params={{ walletId }}
          aria-label={`Kembali ke ${wallet.name}`}
          className="-ml-2 flex size-11 items-center justify-center rounded-full"
        >
          <BackIcon size={24} aria-hidden />
        </Link>
        <span className="rounded-full bg-muted px-2.5 py-1 text-sm font-bold">Dari cocokkan saldo</span>
      </header>

      <div className="flex flex-col gap-0.5">
        <h1 className="text-2xl font-extrabold tracking-display">
          {isExpense ? 'Pengeluaran yang lupa dicatat' : 'Pemasukan yang lupa dicatat'}
        </h1>
        <p className="text-sm text-muted-foreground">Nominal dan rekening udah diisi dari selisih.</p>
      </div>

      <div className="flex flex-col gap-0.5 rounded-[14px] border border-border bg-surface px-4 py-3.5">
        <span className="text-sm text-muted-foreground">Nominal</span>
        <span className="text-3xl font-extrabold tracking-display tabular-nums">{formatRupiah(amount)}</span>
      </div>

      <FormProvider {...form}>
        <form
          id="reconcile-form"
          onSubmit={form.handleSubmit(submit)}
          className="flex flex-col divide-y divide-border rounded-[14px] border border-border bg-surface"
        >
          {isExpense && (
            <CategoryField<ReconcileFormValues>
              name="categoryId"
              label="Pos"
              hint="Wajib, biar masuk anggaran"
              options={summary.spend.filter(isSpendingCategory)}
            />
          )}
          <div className="flex min-h-14 items-center justify-between gap-3 px-4">
            <span className="flex flex-col">
              <span className="text-sm text-muted-foreground">{isExpense ? 'Dari' : 'Ke'}</span>
              <span className="text-xs text-muted-foreground">Dikunci, sesuai rekening yang dicocokkan</span>
            </span>
            <span className="text-base font-bold">{wallet.name}</span>
          </div>
          <FormDate<ReconcileFormValues> name="occurredAt" label="Tanggal" />
          <FormInput<ReconcileFormValues> name="note" label="Catatan" placeholder="Opsional" maxLength={120} enterKeyHint="done" />
        </form>
      </FormProvider>

      {stillValid ? (
        <p className="px-1 text-sm text-muted-foreground">
          Setelah disimpan, saldo {wallet.name} jadi {formatRupiah(actual)} dan cocok sama app bank. Nggak ada baris penyesuaian.
        </p>
      ) : (
        <p role="alert" className="px-1 text-sm font-bold text-danger">
          Saldo di Catat sekarang {formatRupiah(wallet.balance)}, jadi selisihnya udah{' '}
          {diff === 0 ? 'nggak ada' : `${diff < 0 ? 'kurang' : 'lebih'} ${formatRupiah(amount)}`}. Cocokkan ulang dari detail
          rekening.
        </p>
      )}

      {save.error && stillValid && (
        <p role="alert" className="text-sm font-bold text-danger">
          {isBalanceChanged(save.error)
            ? `Saldo di Catat barusan berubah jadi ${formatRupiah(wallet.balance)}. Nominal udah dihitung ulang, cek lagi.`
            : save.error.message}
        </p>
      )}

      <Button type="submit" form="reconcile-form" size="lg" disabled={!canSave} className="h-12 text-base font-bold">
        {save.isPending ? 'Menyimpan…' : isExpense && !categoryId ? 'Simpan (pilih pos dulu)' : 'Simpan'}
      </Button>
    </div>
  )
}
