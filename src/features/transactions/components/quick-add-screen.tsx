import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { CategoryField, DateTimeField, Numpad, WalletField } from '@/components/forms'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { showToast } from '@/components/ui/toast'
import { moneySummaryQueryOptions } from '@/features/cycle/queries'
import { cn } from '@/lib/cn'
import { formatRupiah, formatRupiahInput } from '@/lib/money'
import { invalidateMoneyQueries } from '@/lib/query'
import { createManualTransaction } from '../server/mutations'

type Kind = 'expense' | 'income'

/** Tambah manual (PRD bagian 9.3): langsung jadi transaksi, tanpa draft. Transfer manual di F6. */
export function QuickAddScreen({ cycleId }: { cycleId: string }) {
  const { data: summary } = useSuspenseQuery(moneySummaryQueryOptions(cycleId))
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const [kind, setKind] = useState<Kind>('expense')
  const [digits, setDigits] = useState('')
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [walletId, setWalletId] = useState(summary.wallets[0]?.id ?? '')
  const [occurredAt, setOccurredAt] = useState(() => new Date().toISOString())
  const [note, setNote] = useState('')

  const amount = Number(digits || 0)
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
      createManualTransaction({
        data: { type: kind, amount, categoryId: kind === 'expense' ? categoryId : null, walletId, occurredAt, note },
      }),
    onSuccess: async () => {
      await invalidateMoneyQueries(queryClient)
      showToast({
        title: `Tersimpan · ${kind === 'expense' ? '−' : '+'}${formatRupiah(amount)}`,
        description: [kind === 'expense' ? category?.name : 'Pemasukan', wallet?.name].filter(Boolean).join(' · '),
      })
      navigate({ to: '/' })
    },
  })

  const canSave = amount > 0 && !!walletId && (kind === 'income' || !!categoryId)

  return (
    <div className="flex flex-col gap-4 py-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => window.history.back()}
          className="min-h-11 cursor-pointer text-base font-semibold text-primary"
        >
          Tutup
        </button>
        <Segmented
          label="Jenis"
          value={kind}
          onChange={setKind}
          className="w-48"
          options={[
            { value: 'expense', label: 'Keluar' },
            { value: 'income', label: 'Masuk' },
          ]}
        />
        <span className="w-12" aria-hidden />
      </div>

      <p
        aria-live="polite"
        aria-label="Nominal"
        className={cn('py-3 text-center text-5xl font-extrabold tracking-display tabular-nums', !amount && 'text-disabled-foreground')}
      >
        Rp{formatRupiahInput(amount) || '0'}
      </p>

      <div className="flex flex-col divide-y divide-border rounded-[14px] border border-border bg-surface">
        {kind === 'expense' && (
          <CategoryField label="Pos" options={summary.spend} value={categoryId} onChange={pickCategory} />
        )}
        <WalletField
          id="add-wallet"
          label={kind === 'expense' ? 'Dari' : 'Ke'}
          wallets={summary.wallets}
          value={walletId}
          onChange={setWalletId}
        />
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

      <Numpad value={digits} onChange={setDigits} />

      {save.error && (
        <p role="alert" className="text-sm font-bold text-danger">
          {save.error.message}
        </p>
      )}

      <Button size="lg" disabled={!canSave || save.isPending} onClick={() => save.mutate()} className="h-13 text-base font-bold">
        {save.isPending ? 'Menyimpan…' : 'Simpan'}
      </Button>
    </div>
  )
}
