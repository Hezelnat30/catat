import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { useCanGoBack, useNavigate, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { CategoryField, DateTimeField, Numpad, WalletField } from '@/components/forms'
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

/** Pos biaya admin terakhir dipakai, biar transfer berikutnya langsung kepilih. */
const FEE_CATEGORY_KEY = 'catat:fee-category'

/** Tambah manual (PRD bagian 9.3): langsung jadi transaksi, tanpa draft. Pindah = transfer antar rekening sendiri. */
type Prefill = { kind?: 'transfer'; to?: string; amount?: number }

export function QuickAddScreen({ cycleId, prefill = {} }: { cycleId: string; prefill?: Prefill }) {
  const { data: summary } = useSuspenseQuery(moneySummaryQueryOptions(cycleId))
  // Prefill Pindah (dari Cocokkan saldo): rekening tujuan terisi, asal = rekening lain pertama.
  const prefillTo = prefill.to && summary.wallets.some((w) => w.id === prefill.to) ? prefill.to : undefined
  const prefillFrom = prefillTo ? summary.wallets.find((w) => w.id !== prefillTo)?.id : undefined
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const router = useRouter()
  const canGoBack = useCanGoBack()

  const [kind, setKind] = useState<Kind>(prefill.kind === 'transfer' && summary.wallets.length > 1 ? 'transfer' : 'expense')
  const [digits, setDigits] = useState(prefill.amount ? String(prefill.amount) : '')
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [walletId, setWalletId] = useState(prefillFrom ?? summary.wallets[0]?.id ?? '')
  const [toWalletId, setToWalletId] = useState(prefillTo ?? summary.wallets[1]?.id ?? '')
  const [occurredAt, setOccurredAt] = useState(() => new Date().toISOString())
  const [note, setNote] = useState('')
  const [savingCategoryId, setSavingCategoryId] = useState<string | null>(null)
  const [feeDigits, setFeeDigits] = useState('')
  const [feeCategoryId, setFeeCategoryId] = useState<string | null>(null)

  const amount = Number(digits || 0)
  const fee = kind === 'transfer' ? Number(feeDigits || 0) : 0
  const spendingOptions = summary.spend.filter(isSpendingCategory)
  const savingOptions = summary.spend.filter((c) => c.kind === 'saving')
  const toWallet = summary.wallets.find((w) => w.id === toWalletId)
  // Ke rekening tabungan: pilih pos tabungan yang diisi (satu pos = otomatis).
  const needsSavingPos = kind === 'transfer' && toWallet?.kind === 'savings' && savingOptions.length > 0
  const savingPos = needsSavingPos ? (savingCategoryId ?? savingOptions[0]?.categoryId ?? null) : null

  function changeFee(value: string) {
    const next = value.replace(/\D/g, '').slice(0, 9)
    setFeeDigits(next)
    if (next && !feeCategoryId) {
      const last = window.localStorage.getItem(FEE_CATEGORY_KEY)
      if (last && spendingOptions.some((c) => c.categoryId === last)) setFeeCategoryId(last)
    }
  }
  const category = summary.spend.find((c) => c.categoryId === categoryId)
  const wallet = summary.wallets.find((w) => w.id === walletId)
  const defaultWalletId = categoryId ? summary.categoryWallet[categoryId] : undefined
  const followsDefault = kind === 'expense' && defaultWalletId === walletId && !!category && !!wallet

  function pickCategory(id: string) {
    setCategoryId(id)
    // Rekening ikut default pos, tetap bisa diganti setelahnya.
    const walletOfCategory = summary.categoryWallet[id]
    if (walletOfCategory && summary.wallets.some((w) => w.id === walletOfCategory)) setWalletId(walletOfCategory)
  }

  const save = useMutation({
    mutationFn: () =>
      kind === 'transfer'
        ? createManualTransfer({
            data: { fromWalletId: walletId, toWalletId, amount, occurredAt, note, categoryId: savingPos, fee, feeCategoryId: fee ? feeCategoryId : null },
          })
        : createManualTransaction({
            data: { type: kind, amount, categoryId: kind === 'expense' ? categoryId : null, walletId, occurredAt, note },
          }),
    onSuccess: async () => {
      await invalidateMoneyQueries(queryClient)
      if (fee && feeCategoryId) window.localStorage.setItem(FEE_CATEGORY_KEY, feeCategoryId)
      showToast({
        title: `Tersimpan · ${kind === 'expense' ? '−' : kind === 'income' ? '+' : ''}${formatRupiah(amount)}`,
        description:
          kind === 'transfer'
            ? `${wallet?.name} → ${toWallet?.name}${fee ? ` · admin ${formatRupiah(fee)}` : ''}`
            : [kind === 'expense' ? category?.name : 'Pemasukan', wallet?.name].filter(Boolean).join(' · '),
      })
      navigate({ to: '/' })
    },
  })

  const canSave =
    amount > 0 &&
    !!walletId &&
    (kind === 'income' ||
      (kind === 'expense' ? !!categoryId : !!toWalletId && toWalletId !== walletId && (!fee || !!feeCategoryId)))

  return (
    // Muat satu layar di atas bottom nav (57px + safe area): numpad + Simpan nempel di bawah.
    // -mb-24 membatalkan pb-24 layout supaya tingginya pas; layar kecil tetap bisa scroll.
    <div className="-mb-24 flex min-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-57px)] flex-col gap-2.5 pt-2 pb-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Tutup"
          onClick={() => (canGoBack ? router.history.back() : navigate({ to: '/' }))}
          className="flex size-11 cursor-pointer items-center justify-center rounded-full bg-muted text-foreground"
        >
          <CloseIcon size={20} aria-hidden />
        </button>
        <Segmented
          label="Jenis"
          value={kind}
          onChange={setKind}
          className="w-64"
          options={[
            { value: 'expense', label: 'Keluar' },
            { value: 'income', label: 'Masuk' },
            ...(summary.wallets.length > 1 ? [{ value: 'transfer' as const, label: 'Pindah' }] : []),
          ]}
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
          <CategoryField label="Pos" options={spendingOptions} value={categoryId} onChange={pickCategory} />
        )}
        <WalletField
          id="add-wallet"
          label={kind === 'income' ? 'Ke' : 'Dari'}
          wallets={summary.wallets}
          value={walletId}
          onChange={setWalletId}
        />
        {kind === 'transfer' && (
          <WalletField
            id="add-to-wallet"
            label="Ke"
            hint={toWalletId === walletId ? 'Pilih rekening lain' : undefined}
            wallets={summary.wallets}
            value={toWalletId}
            onChange={setToWalletId}
          />
        )}
        {needsSavingPos && (
          <CategoryField label="Pos tabungan" options={savingOptions} value={savingPos} onChange={setSavingCategoryId} />
        )}
        {kind === 'transfer' && (
          <label className="flex min-h-14 items-center justify-between gap-3 px-4">
            <span className="text-sm text-muted-foreground">Biaya admin</span>
            <span className="flex items-center gap-1">
              <span className="text-base font-semibold text-muted-foreground">Rp</span>
              <input
                value={formatRupiahInput(Number(feeDigits || 0)) || ''}
                onChange={(event) => changeFee(event.currentTarget.value)}
                inputMode="numeric"
                placeholder="Opsional"
                aria-label="Biaya admin"
                className="w-28 bg-transparent text-right text-base font-semibold tabular-nums outline-none"
              />
            </span>
          </label>
        )}
        {fee > 0 && (
          <CategoryField label="Pos admin" options={spendingOptions} value={feeCategoryId} onChange={setFeeCategoryId} />
        )}
        <DateTimeField id="add-time" label="Tanggal" value={occurredAt} onChange={setOccurredAt} />
        <label className="flex min-h-14 items-center justify-between gap-3 px-4">
          <span className="text-sm text-muted-foreground">Catatan</span>
          <input
            value={note}
            onChange={(event) => setNote(event.currentTarget.value)}
            placeholder="Opsional"
            maxLength={120}
            className="min-w-0 flex-1 bg-transparent text-right text-base font-semibold outline-none"
          />
        </label>
      </div>

      {followsDefault && (
        <p className="px-1 text-sm text-muted-foreground">
          Rekening ikut default pos: {category.name} → {wallet.name}.
        </p>
      )}

      <div className="mt-auto flex flex-col gap-3">
        <Numpad value={digits} onChange={setDigits} />

        {save.error && (
          <p role="alert" className="text-sm font-bold text-danger">
            {save.error.message}
          </p>
        )}

        <Button size="lg" disabled={!canSave || save.isPending} onClick={() => save.mutate()} className="h-12 text-base font-bold">
          {save.isPending ? 'Menyimpan…' : 'Simpan'}
        </Button>
      </div>
    </div>
  )
}
