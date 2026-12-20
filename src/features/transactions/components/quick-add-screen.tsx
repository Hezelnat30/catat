import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { useCanGoBack, useNavigate, useRouter } from '@tanstack/react-router'
import { Controller, FormProvider, useForm, useWatch } from 'react-hook-form'
import { CategoryField, FormDate, FormInput, Numpad, WalletField } from '@/components/forms'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { showToast } from '@/components/ui/toast'
import { moneySummaryQueryOptions } from '@/features/cycle/queries'
import { icons } from '@/constants/icons'
import { isSpendingCategory } from '@/lib/budget'
import { cn } from '@/lib/cn'
import { formatRupiah, formatRupiahInput } from '@/lib/money'
import { invalidateMoneyQueries } from '@/lib/query'
import { createManualTransaction, createManualTransfer } from '../server/mutations'

const CloseIcon = icons.close

type Kind = 'expense' | 'income' | 'transfer'

type QuickAddValues = {
  kind: Kind
  /** Digit numpad tanpa pemisah ("28000"). */
  digits: string
  categoryId: string | null
  walletId: string
  toWalletId: string
  occurredAt: string
  note: string
  savingCategoryId: string | null
  fee: number
  feeCategoryId: string | null
}

/** Pos biaya admin terakhir dipakai, biar transfer berikutnya langsung kepilih. */
const FEE_CATEGORY_KEY = 'catat:fee-category'

/** Prefill dari Cocokkan saldo → "Dipindah dari rekening lain". */
type Prefill = { kind?: 'transfer'; to?: string; amount?: number }

/** Tambah manual (PRD bagian 9.3): langsung jadi transaksi, tanpa draft. Pindah = transfer antar rekening sendiri. */
export function QuickAddScreen({ cycleId, prefill = {} }: { cycleId: string; prefill?: Prefill }) {
  const { data: summary } = useSuspenseQuery(moneySummaryQueryOptions(cycleId))
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const router = useRouter()
  const canGoBack = useCanGoBack()

  const spendingOptions = summary.spend.filter(isSpendingCategory)
  const savingOptions = summary.spend.filter((c) => c.kind === 'saving')

  // Prefill Pindah: rekening tujuan terisi, asal = rekening lain pertama.
  const prefillTo = prefill.to && summary.wallets.some((w) => w.id === prefill.to) ? prefill.to : undefined
  const prefillFrom = prefillTo ? summary.wallets.find((w) => w.id !== prefillTo)?.id : undefined

  const form = useForm<QuickAddValues>({
    defaultValues: {
      kind: prefill.kind === 'transfer' && summary.wallets.length > 1 ? 'transfer' : 'expense',
      digits: prefill.amount ? String(prefill.amount) : '',
      categoryId: null,
      walletId: prefillFrom ?? summary.wallets[0]?.id ?? '',
      toWalletId: prefillTo ?? summary.wallets[1]?.id ?? '',
      occurredAt: new Date().toISOString(),
      note: '',
      // Satu pos tabungan = otomatis kepilih.
      savingCategoryId: savingOptions[0]?.categoryId ?? null,
      fee: 0,
      feeCategoryId: null,
    },
  })
  const { control, setValue, getValues, handleSubmit } = form
  const { kind, digits, categoryId, walletId, toWalletId, savingCategoryId, fee: feeValue, feeCategoryId } = useWatch({ control })

  const amount = Number(digits || 0)
  const fee = kind === 'transfer' ? (feeValue ?? 0) : 0
  const toWallet = summary.wallets.find((w) => w.id === toWalletId)
  // Ke rekening tabungan: pilih pos tabungan yang diisi.
  const needsSavingPos = kind === 'transfer' && toWallet?.kind === 'savings' && savingOptions.length > 0
  const category = summary.spend.find((c) => c.categoryId === categoryId)
  const wallet = summary.wallets.find((w) => w.id === walletId)
  const defaultWalletId = categoryId ? summary.categoryWallet[categoryId] : undefined
  const followsDefault = kind === 'expense' && defaultWalletId === walletId && !!category && !!wallet

  function pickCategory(id: string) {
    // Rekening ikut default pos, tetap bisa diganti setelahnya.
    const walletOfCategory = summary.categoryWallet[id]
    if (walletOfCategory && summary.wallets.some((w) => w.id === walletOfCategory)) setValue('walletId', walletOfCategory)
  }

  function changeFee(value: string | number) {
    // Pos admin ikut yang terakhir dipakai.
    if (!value || getValues('feeCategoryId')) return
    const last = window.localStorage.getItem(FEE_CATEGORY_KEY)
    if (last && spendingOptions.some((c) => c.categoryId === last)) setValue('feeCategoryId', last)
  }

  const save = useMutation({
    mutationFn: (values: QuickAddValues) => {
      const total = Number(values.digits || 0)
      if (values.kind === 'transfer') {
        return createManualTransfer({
          data: {
            fromWalletId: values.walletId,
            toWalletId: values.toWalletId,
            amount: total,
            occurredAt: values.occurredAt,
            note: values.note,
            categoryId: needsSavingPos ? values.savingCategoryId : null,
            fee: values.fee,
            feeCategoryId: values.fee ? values.feeCategoryId : null,
          },
        })
      }
      return createManualTransaction({
        data: {
          type: values.kind,
          amount: total,
          categoryId: values.kind === 'expense' ? values.categoryId : null,
          walletId: values.walletId,
          occurredAt: values.occurredAt,
          note: values.note,
        },
      })
    },
    onSuccess: async (_, values) => {
      await invalidateMoneyQueries(queryClient)
      if (values.kind === 'transfer' && values.fee && values.feeCategoryId) {
        window.localStorage.setItem(FEE_CATEGORY_KEY, values.feeCategoryId)
      }
      showToast({
        title: `Tersimpan · ${values.kind === 'expense' ? '−' : values.kind === 'income' ? '+' : ''}${formatRupiah(amount)}`,
        description:
          values.kind === 'transfer'
            ? `${wallet?.name} → ${toWallet?.name}${fee ? ` · admin ${formatRupiah(fee)}` : ''}`
            : [values.kind === 'expense' ? category?.name : 'Pemasukan', wallet?.name].filter(Boolean).join(' · '),
      })
      navigate({ to: '/' })
    },
  })

  const canSave =
    amount > 0 &&
    !!walletId &&
    (kind === 'income' ||
      (kind === 'expense'
        ? !!categoryId
        : !!toWalletId && toWalletId !== walletId && (!needsSavingPos || !!savingCategoryId) && (!fee || !!feeCategoryId)))

  return (
    <FormProvider {...form}>
      {/* Muat satu layar di atas bottom nav (57px + safe area): numpad + Simpan nempel di bawah.
          -mb-24 membatalkan pb-24 layout supaya tingginya pas; layar kecil tetap bisa scroll. */}
      <form
        onSubmit={handleSubmit((values) => {
          // Enter di keyboard tetap submit; abaikan kalau isian belum lengkap.
          if (canSave && !save.isPending) save.mutate(values)
        })}
        className="-mb-24 flex min-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-57px)] flex-col gap-2.5 pt-2 pb-3"
      >
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Tutup"
            onClick={() => (canGoBack ? router.history.back() : navigate({ to: '/' }))}
            className="flex size-11 cursor-pointer items-center justify-center rounded-full bg-muted text-foreground"
          >
            <CloseIcon size={20} aria-hidden />
          </button>
          <Controller
            control={control}
            name="kind"
            render={({ field }) => (
              <Segmented
                label="Jenis"
                value={field.value}
                onChange={field.onChange}
                className="w-64"
                options={[
                  { value: 'expense', label: 'Keluar' },
                  { value: 'income', label: 'Masuk' },
                  ...(summary.wallets.length > 1 ? [{ value: 'transfer' as const, label: 'Pindah' }] : []),
                ]}
              />
            )}
          />
          <span className="size-11" aria-hidden />
        </div>

        <p
          aria-live="polite"
          aria-label="Nominal"
          className={cn('py-1 text-center text-5xl font-extrabold tracking-display tabular-nums', !amount && 'text-disabled-foreground')}
        >
          Rp{formatRupiahInput(amount) || '0'}
        </p>

        <div className="flex flex-col divide-y divide-border rounded-[14px] border border-border bg-surface">
          {kind === 'expense' && (
            <CategoryField<QuickAddValues> name="categoryId" label="Pos" options={spendingOptions} onValueChange={pickCategory} />
          )}
          <WalletField<QuickAddValues> name="walletId" label={kind === 'income' ? 'Ke' : 'Dari'} wallets={summary.wallets} />
          {kind === 'transfer' && (
            <WalletField<QuickAddValues>
              name="toWalletId"
              label="Ke"
              hint={toWalletId === walletId ? 'Pilih rekening lain' : undefined}
              wallets={summary.wallets}
            />
          )}
          {needsSavingPos && <CategoryField<QuickAddValues> name="savingCategoryId" label="Pos tabungan" options={savingOptions} />}
          {kind === 'transfer' && (
            <FormInput<QuickAddValues> name="fee" label="Biaya admin" rupiah onValueChange={changeFee} enterKeyHint="done" placeholder="Opsional" />
          )}
          {fee > 0 && <CategoryField<QuickAddValues> name="feeCategoryId" label="Pos admin" options={spendingOptions} />}
          <FormDate<QuickAddValues> name="occurredAt" label="Tanggal" />
          <FormInput<QuickAddValues> name="note" label="Catatan" placeholder="Opsional" maxLength={120} enterKeyHint="done" />
        </div>

        {followsDefault && (
          <p className="px-1 text-sm text-muted-foreground">
            Rekening ikut default pos: {category.name} → {wallet.name}.
          </p>
        )}

        <div className="mt-auto flex flex-col gap-3">
          <Controller
            control={control}
            name="digits"
            render={({ field }) => <Numpad value={field.value} onChange={field.onChange} />}
          />

          {save.error && (
            <p role="alert" className="text-sm font-bold text-danger">
              {save.error.message}
            </p>
          )}

          <Button type="submit" size="lg" disabled={!canSave || save.isPending} className="h-12 text-base font-bold">
            {save.isPending ? 'Menyimpan…' : 'Simpan'}
          </Button>
        </div>
      </form>
    </FormProvider>
  )
}
