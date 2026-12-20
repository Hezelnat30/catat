import { CategoryField, FormDate, FormInput, WalletField } from '@/components/common/forms'
import { Button, buttonVariants } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { Sheet } from '@/components/ui/sheet'
import { showToast } from '@/components/ui/toast'
import { icons } from '@/constants/icons'
import { moneySummaryQueryOptions } from '@/features/cycle/queries'
import type { MoneySummary, ReviewData } from '@/features/transactions/types'
import { isSpendingCategory } from '@/lib/budget'
import { formatRupiah, formatRupiahInput, parseRupiahInput } from '@/lib/money'
import { invalidateMoneyQueries } from '@/lib/query'
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import { Controller, FormProvider, useForm, useWatch } from 'react-hook-form'
import { reviewQueryOptions } from '../queries'
import { discardDraft, saveDraft, saveTransferDraft, undoSaveDraft } from '../server/mutations'

const SOURCE_APP_LABEL: Record<string, string> = { mybca: 'myBCA', blu: 'blu' }
const PrevIcon = icons.back
const NextIcon = icons.next

/**
 * Pindah ke draft pending sebelum/sesudahnya tanpa harus simpan/buang dulu. `replace` biar
 * tombol Back browser tetap balik ke Beranda, bukan muter di antara draft.
 */
function DraftPager({ pendingIds, position }: { pendingIds: string[]; position: number }) {
  const prevId = position > 0 ? pendingIds[position - 1] : undefined
  const nextId = position >= 0 ? pendingIds[position + 1] : undefined
  const buttonClass = 'flex size-11 items-center justify-center text-foreground'
  const disabledClass = 'flex size-11 items-center justify-center text-disabled-foreground'

  return (
    <nav aria-label="Pindah draft" className="flex items-center gap-1">
      {prevId ? (
        <Link to="/draft/$draftId" params={{ draftId: prevId }} replace preload="intent" aria-label="Draft sebelumnya" className={buttonClass}>
          <PrevIcon size={20} aria-hidden />
        </Link>
      ) : (
        <span aria-hidden className={disabledClass}>
          <PrevIcon size={20} />
        </span>
      )}
      <span className="min-w-14 text-center text-sm font-semibold text-muted-foreground tabular-nums">
        {position + 1} dari {pendingIds.length}
      </span>
      {nextId ? (
        <Link to="/draft/$draftId" params={{ draftId: nextId }} replace preload="intent" aria-label="Draft berikutnya" className={buttonClass}>
          <NextIcon size={20} aria-hidden />
        </Link>
      ) : (
        <span aria-hidden className={disabledClass}>
          <NextIcon size={20} />
        </span>
      )}
    </nav>
  )
}

type Mode = 'expense' | 'transfer'

type ReviewValues = {
  mode: Mode
  amount: number
  merchant: string
  categoryId: string | null
  walletId: string
  toWalletId: string
  occurredAt: string
  remember: boolean
}

/**
 * Review draft (PRD bagian 3.4–3.6). Simpan/Buang = drawer turun ke Beranda. Draft lain bisa
 * dibuka langsung lewat tombol ‹ › di header tanpa harus memproses draft ini dulu. Angka diambil ulang setelah drawer tertutup, supaya isi drawer
 * nggak berganti jadi "udah diproses" di tengah animasi.
 */
export function ReviewScreen({ draftId, cycleId }: { draftId: string; cycleId: string }) {
  const { data: review } = useSuspenseQuery(reviewQueryOptions(draftId))
  const { data: summary } = useSuspenseQuery(moneySummaryQueryOptions(cycleId))
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  async function close() {
    await navigate({ to: '/' })
    await invalidateMoneyQueries(queryClient)
  }

  if (review.draft.status !== 'pending') {
    return (
      <Sheet label="Cek draft" onClose={close} header={<h2 className="text-xl font-extrabold">Draft ini udah diproses</h2>}>
        <p className="text-sm text-muted-foreground">Mungkin udah disimpan atau dibuang dari tab lain.</p>
        <Link to="/" className={buttonVariants({ size: 'lg', className: 'h-12 text-base font-bold' })}>
          Ke Beranda
        </Link>
      </Sheet>
    )
  }

  return <ReviewForm review={review} summary={summary} onClose={close} />
}

function ReviewForm({ review, summary, onClose }: { review: ReviewData; summary: MoneySummary; onClose: () => void }) {
  const { draft } = review
  const parsed = draft.parsed
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const form = useForm<ReviewValues>({
    defaultValues: {
      mode: parsed?.kind === 'transfer' ? 'transfer' : 'expense',
      amount: parsed?.amount ?? 0,
      merchant: parsed?.merchant ?? '',
      categoryId: draft.suggestedCategoryId,
      walletId: draft.suggestedWalletId ?? '',
      toWalletId: review.suggestedToWalletId ?? '',
      occurredAt: parsed?.occurredAt ?? draft.receivedAt,
      remember: true,
    },
  })
  const { control, register, getValues, setValue, reset } = form
  useEffect(() => {
    reset({
      mode: parsed?.kind === 'transfer' ? 'transfer' : 'expense',
      amount: parsed?.amount ?? 0,
      merchant: parsed?.merchant ?? '',
      categoryId: draft.suggestedCategoryId,
      walletId: draft.suggestedWalletId ?? '',
      toWalletId: review.suggestedToWalletId ?? '',
      occurredAt: parsed?.occurredAt ?? draft.receivedAt,
      remember: true,
    })
  }, [draft.id, draft.suggestedCategoryId, draft.suggestedWalletId, draft.receivedAt, parsed, review.suggestedToWalletId, reset])

  const values = useWatch({ control })
  const mode = values.mode ?? 'expense'
  const amount = values.amount ?? 0
  const merchant = values.merchant ?? ''
  const { categoryId, walletId, toWalletId, remember } = values

  const position = review.pendingIds.indexOf(draft.id)
  const sourceLabel = parsed ? SOURCE_APP_LABEL[parsed.sourceApp] : undefined
  const wallet = summary.wallets.find((w) => w.id === walletId)
  const toWallet = summary.wallets.find((w) => w.id === toWalletId)
  const category = summary.spend.find((c) => c.categoryId === categoryId)

  function showSavedToast(title: string, description: string) {
    showToast({
      title,
      description,
      action: {
        label: 'Urungkan',
        onClick: async () => {
          try {
            await undoSaveDraft({ data: draft.id })
            await invalidateMoneyQueries(queryClient)
            navigate({ to: '/draft/$draftId', params: { draftId: draft.id } })
          } catch (error) {
            showToast({ title: 'Gagal diurungkan', description: error instanceof Error ? error.message : undefined })
          }
        },
      },
    })
  }

  const save = useMutation({
    mutationFn: async () => {
      const { mode, amount, merchant, categoryId, walletId, toWalletId, occurredAt, remember } = getValues()
      if (mode === 'transfer') {
        await saveTransferDraft({
          data: { draftId: draft.id, fromWalletId: walletId, toWalletId, amount, occurredAt },
        })
        return
      }
      if (!categoryId) throw new Error('Pilih pos dulu')
      await saveDraft({
        data: { draftId: draft.id, amount, categoryId, walletId, occurredAt, merchant, remember: remember && !!merchant.trim() },
      })
    },
    onSuccess: () =>
      mode === 'transfer'
        ? showSavedToast(`Tersimpan · ${formatRupiah(amount)}`, `Transfer · ${wallet?.name} → ${toWallet?.name}`)
        : showSavedToast(
            `Tersimpan · −${formatRupiah(amount)}`,
            [category?.name, wallet?.name, remember && merchant.trim() ? 'merchant diingat' : null].filter(Boolean).join(' · '),
          ),
  })

  const discard = useMutation({
    mutationFn: () => discardDraft({ data: draft.id }),
    onSuccess: () => showToast({ title: 'Draft dibuang' }),
  })

  const canSave =
    amount > 0 &&
    !!walletId &&
    (mode === 'expense' ? !!categoryId : !!toWalletId && toWalletId !== walletId)

  const preview =
    mode === 'expense'
      ? [
          wallet && `saldo ${wallet.name} ${formatRupiah(wallet.balance - amount)}`,
          category && `sisa ${category.name} ${formatRupiah(category.remaining - amount)}`,
        ]
      : [
          wallet && `saldo ${wallet.name} ${formatRupiah(wallet.balance - amount)}`,
          toWallet && `${toWallet.name} ${formatRupiah(toWallet.balance + amount)}`,
        ]

  return (
    <FormProvider {...form}>
      <Sheet
        label="Cek draft"
        onClose={onClose}
        header={
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold">Cek draft</h2>
            {position >= 0 && review.pendingIds.length > 1 && <DraftPager pendingIds={review.pendingIds} position={position} />}
          </div>
        }
      >
        {(close) => (
          <>
            {draft.parseStatus !== 'ok' && (
              <p className="rounded-md bg-warning-subtle px-3 py-2 text-sm">
                {draft.parseStatus === 'failed'
                  ? 'Struknya belum kebaca. Isi sendiri, teks struknya ada di bawah.'
                  : 'Sebagian struk belum kebaca. Cek lagi isinya.'}
              </p>
            )}

            <Controller
              control={control}
              name="mode"
              render={({ field }) => (
                <Segmented
                  label="Jenis"
                  value={field.value}
                  onChange={field.onChange}
                  options={[
                    { value: 'expense', label: 'Pengeluaran' },
                    { value: 'transfer', label: 'Transfer' },
                  ]}
                />
              )}
            />

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-muted-foreground">Nominal</span>
              <span className="flex h-16 items-center gap-2 rounded-md border-[1.5px] border-primary bg-surface px-4">
                <span className="text-lg font-bold text-muted-foreground">Rp</span>
                <input
                  inputMode="numeric"
                  autoComplete="off"
                  enterKeyHint="done"
                  value={formatRupiahInput(amount)}
                  onChange={(event) => setValue('amount', parseRupiahInput(event.currentTarget.value), { shouldDirty: true })}
                  className="min-w-0 flex-1 bg-transparent text-3xl font-extrabold tabular-nums outline-none"
                />
              </span>
            </label>

            <div className="flex flex-col divide-y divide-border rounded-[14px] border border-border bg-surface">
              {mode === 'expense' ? (
                <>
                  <FormInput
                    name="merchant"
                    label="Merchant"
                    placeholder="Nama tempat"
                    maxLength={120}
                    enterKeyHint="done"
                  />
                  <CategoryField
                    name="categoryId"
                    label="Pos"
                    hint={draft.suggestedCategoryId && categoryId === draft.suggestedCategoryId ? 'saran dari nama merchant' : undefined}
                    options={summary.spend.filter(isSpendingCategory)}
                  />
                  <WalletField
                    name="walletId"
                    label="Dari"
                    hint={sourceLabel && walletId === draft.suggestedWalletId ? `kebaca dari struk ${sourceLabel}` : undefined}
                    wallets={summary.wallets}
                  />
                </>
              ) : (
                <>
                  <WalletField
                    name="walletId"
                    label="Dari"
                    hint={sourceLabel && walletId === draft.suggestedWalletId ? `kebaca dari struk ${sourceLabel}` : undefined}
                    wallets={summary.wallets}
                    // Asal = tujuan nggak boleh: kosongkan tujuan biar user pilih ulang.
                    onValueChange={(id) => {
                      if (id === getValues('toWalletId')) setValue('toWalletId', '')
                    }}
                  />
                  <WalletField name="toWalletId" label="Ke" wallets={summary.wallets.filter((w) => w.id !== walletId)} />
                </>
              )}
              <FormDate
                name="occurredAt"
                label="Tanggal"
                hint={parsed?.occurredAt ? 'dari struk' : 'tanggal struk masuk'}
              />
            </div>

            {mode === 'expense' && merchant.trim() && (
              <label className="flex min-h-11 cursor-pointer items-center gap-3 px-1">
                <input
                  type="checkbox"
                  {...register('remember')}
                  className="size-5 accent-primary"
                />
                <span className="text-sm">
                  Ingat: <strong>{merchant.trim()}</strong>
                  {category && ` → ${category.name}`}
                  {wallet && ` · ${wallet.name}`}
                </span>
              </label>
            )}

            {/* Teks struk cuma muncul kalau parser gagal total: satu-satunya sumber buat isi manual. */}
            {draft.parseStatus === 'failed' && (
              <details className="rounded-md border border-border bg-surface px-4 py-3">
                <summary className="cursor-pointer text-sm font-semibold">Teks struk</summary>
                <pre className="mt-2 font-sans text-sm whitespace-pre-wrap text-muted-foreground">{draft.rawText}</pre>
              </details>
            )}

            {amount > 0 && preview.some(Boolean) && (
              <p className="px-1 text-sm text-muted-foreground">Setelah disimpan: {preview.filter(Boolean).join(' · ')}</p>
            )}

            {(save.error || discard.error) && (
              <p role="alert" className="text-sm font-bold text-danger">
                {(save.error ?? discard.error)?.message}
              </p>
            )}

            <div className="mt-auto flex gap-2.5">
              <Button
                variant="outline"
                size="lg"
                disabled={discard.isPending || save.isPending}
                onClick={() => discard.mutate(undefined, { onSuccess: close })}
                className="h-12 flex-1 border-danger text-base font-bold text-danger"
              >
                Buang
              </Button>
              <Button
                size="lg"
                disabled={!canSave || save.isPending || discard.isPending}
                onClick={() => save.mutate(undefined, { onSuccess: close })}
                className="h-12 flex-[2] text-base font-bold"
              >
                {save.isPending ? 'Menyimpan…' : 'Simpan'}
              </Button>
            </div>
          </>
        )}
      </Sheet>
    </FormProvider>
  )
}
