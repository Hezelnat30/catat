import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Numpad } from '@/components/common/forms'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { icons } from '@/constants/icons'
import { cn } from '@/lib/cn'
import { formatJakartaDayMonth } from '@/lib/date'
import { formatRupiah, formatRupiahInput } from '@/lib/money'
import type { WalletDetail } from '../types'
import { isBalanceChanged, useReconcile } from './use-reconcile'

const InfoIcon = icons.info

type Source = 'expense' | 'income' | 'transfer' | 'adjustment'

type SourceOption = { value: Source; title: string; text: string; cutsBudget: boolean }

function sourceOptions(diff: number, walletName: string, actual: number): SourceOption[] {
  const amount = formatRupiah(Math.abs(diff))
  const adjust: SourceOption = {
    value: 'adjustment',
    title: 'Nggak tahu, sesuaikan aja',
    text: `Saldo ${walletName} jadi ${formatRupiah(actual)}. Dicatat sebagai selisih, nggak masuk pos mana pun.`,
    cutsBudget: false,
  }
  if (diff < 0) {
    return [
      { value: 'expense', title: 'Ada pengeluaran yang lupa dicatat', text: `Catat ${amount} sebagai pengeluaran dan pilih posnya.`, cutsBudget: true },
      adjust,
    ]
  }
  return [
    { value: 'income', title: 'Ada pemasukan yang lupa dicatat', text: `Catat ${amount} sebagai pemasukan ke ${walletName}.`, cutsBudget: false },
    { value: 'transfer', title: 'Dipindah dari rekening lain', text: `Buka Pindah dengan ${amount} ke ${walletName}. Setelah disimpan, cocokkan lagi.`, cutsBudget: false },
    adjust,
  ]
}

const SUBMIT_LABEL: Record<Source, string> = {
  expense: 'Lanjut isi pengeluaran',
  income: 'Lanjut isi pemasukan',
  transfer: 'Buka Pindah',
  adjustment: 'Sesuaikan saldo',
}

/** Selisih live: "Kurang RpY" / "Lebih RpY" / "Udah cocok". */
function DiffRow({ diff }: { diff: number | null }) {
  return (
    <div
      aria-live="polite"
      className={cn(
        'flex items-center justify-between rounded-b-[13px] px-4 py-2.5 text-base',
        diff === null ? 'bg-muted' : diff === 0 ? 'bg-success-subtle' : 'bg-warning-subtle',
      )}
    >
      <span>Selisih</span>
      <strong className="tabular-nums">
        {diff === null ? '–' : diff === 0 ? 'Udah cocok' : `${diff < 0 ? 'Kurang' : 'Lebih'} ${formatRupiah(Math.abs(diff))}`}
      </strong>
    </div>
  )
}

/** Langkah 1: ketik saldo asli (bukan selisih). */
function InputStep({
  wallet,
  digits,
  onDigits,
  onNext,
  onLeave,
  pending,
  error,
}: {
  wallet: WalletDetail
  digits: string
  onDigits: (digits: string) => void
  onNext: () => void
  /** Tutup sheet sebelum pindah ke daftar transaksi (link "sejak dicocokkan", link draft). */
  onLeave: () => void
  pending: boolean
  error: string | null
}) {
  const diff = digits === '' ? null : Number(digits) - wallet.balance

  return (
    <>
      <div className="flex flex-col rounded-[14px] border border-border bg-surface">
        <div className="flex justify-between border-b border-border px-4 py-3 text-sm">
          <span className="text-muted-foreground">Saldo di Catat</span>
          <strong className="tabular-nums">{formatRupiah(wallet.balance)}</strong>
        </div>
        <p id="reconcile-actual-label" className="px-4 pt-3 text-sm font-bold">
          Saldo {wallet.name} di app bank sekarang
        </p>
        <output
          aria-labelledby="reconcile-actual-label"
          className={cn(
            'mx-4 mt-1.5 mb-3 flex h-13 items-center rounded-md px-3.5 text-2xl font-extrabold tabular-nums shadow-[inset_0_0_0_2px_var(--color-primary)]',
            !digits && 'text-disabled-foreground',
          )}
        >
          Rp{formatRupiahInput(Number(digits || 0)) || '0'}
        </output>
        <DiffRow diff={diff} />
      </div>

      {wallet.pendingDrafts.count > 0 && wallet.pendingDrafts.firstId && (
        <div className="flex items-start gap-2.5 rounded-md bg-muted px-3 py-2.5">
          <InfoIcon size={20} aria-hidden className="mt-0.5 shrink-0 text-primary" />
          <p className="text-sm">
            Ada {wallet.pendingDrafts.count} draft {wallet.name} belum dicek.{' '}
            <Link
              to="/draft/$draftId"
              params={{ draftId: wallet.pendingDrafts.firstId }}
              onClick={onLeave}
              className="font-bold underline"
            >
              Cek dulu
            </Link>
            , bisa jadi selisihnya dari situ.
          </p>
        </div>
      )}

      <Link
        to="/wallets/$walletId"
        params={{ walletId: wallet.id }}
        search={{ since: wallet.since.at }}
        onClick={onLeave}
        className="min-h-11 w-fit content-center text-sm font-bold underline"
      >
        Lihat {wallet.since.transactionCount} transaksi {wallet.name}{' '}
        {wallet.since.reconciled ? `sejak dicocokkan ${formatJakartaDayMonth(wallet.since.at)}` : 'sejak rekening dibuat'}
      </Link>

      <Numpad value={digits} onChange={onDigits} />

      {error && (
        <p role="alert" className="text-sm font-bold text-danger">
          {error}
        </p>
      )}

      <Button size="lg" disabled={digits === '' || pending} onClick={onNext} className="h-12 text-base font-bold">
        {pending ? 'Menyimpan…' : 'Lanjut'}
      </Button>
    </>
  )
}

/** Langkah 2: pilih asal selisih (radio card). */
function SourceStep({
  options,
  choice,
  onChoice,
  onSubmit,
  pending,
  error,
}: {
  options: SourceOption[]
  choice: Source | null
  onChoice: (value: Source) => void
  onSubmit: () => void
  pending: boolean
  error: string | null
}) {
  return (
    <>
      <div role="radiogroup" aria-label="Sumber selisih" className="flex flex-col gap-2.5">
        {options.map((option) => {
          const checked = choice === option.value
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={checked}
              onClick={() => onChoice(option.value)}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-[16px] bg-surface px-4 py-3.5 text-left',
                checked ? 'shadow-[inset_0_0_0_2px_var(--color-primary)]' : 'shadow-[inset_0_0_0_1px_var(--color-border)]',
              )}
            >
              <span
                aria-hidden
                className={cn(
                  'mt-0.5 size-5.5 shrink-0 rounded-full bg-surface',
                  checked ? 'shadow-[inset_0_0_0_7px_var(--color-primary)]' : 'shadow-[inset_0_0_0_2px_var(--color-input)]',
                )}
              />
              <span className="flex flex-col gap-1">
                <strong className="text-base">{option.title}</strong>
                <span className="text-sm text-muted-foreground">{option.text}</span>
                <span
                  className={cn(
                    'w-fit rounded-full px-2 py-0.5 text-xs font-bold',
                    option.cutsBudget ? 'bg-warning-subtle' : 'bg-muted',
                  )}
                >
                  {option.cutsBudget ? 'Motong anggaran' : 'Nggak motong anggaran'}
                </span>
              </span>
            </button>
          )
        })}
      </div>
      <p className="text-sm text-muted-foreground">Kalau cuma sebagian yang lo inget, catat yang inget dulu, lalu cocokkan lagi.</p>

      {error && (
        <p role="alert" className="text-sm font-bold text-danger">
          {error}
        </p>
      )}

      <Button size="lg" disabled={!choice || pending} onClick={onSubmit} className="h-12 text-base font-bold">
        {pending ? 'Menyimpan…' : choice ? SUBMIT_LABEL[choice] : 'Pilih asal selisihnya'}
      </Button>
    </>
  )
}

/**
 * Cocokkan saldo (PRD bagian 3.9): saldo asli → selisih → asal selisih. Selisih 0 langsung
 * disimpan `matched`. Saldo app dibaca dari query detail rekening, jadi kalau `balance_changed`
 * angka baru langsung tampil setelah refetch.
 */
export function ReconcileSheet({ wallet, onClose }: { wallet: WalletDetail; onClose: () => void }) {
  const navigate = useNavigate()
  const [digits, setDigits] = useState('')
  const [step, setStep] = useState<'input' | 'source'>('input')
  const [choice, setChoice] = useState<Source | null>(null)
  const reconcile = useReconcile(wallet)

  const actual = Number(digits || 0)
  const diff = actual - wallet.balance
  const changedMessage = isBalanceChanged(reconcile.error)
    ? `Saldo di Catat barusan berubah jadi ${formatRupiah(wallet.balance)}. Cek lagi selisihnya.`
    : null
  const error = changedMessage ?? reconcile.error?.message ?? null

  function save(close: () => void, resolution: 'adjustment') {
    reconcile.mutate(
      { actualBalance: actual, expectedAppBalance: wallet.balance, resolution, categoryId: null, occurredAt: null, note: '' },
      {
        onSuccess: close,
        onError: (err) => {
          if (isBalanceChanged(err)) setStep('input')
        },
      },
    )
  }

  function next(close: () => void) {
    reconcile.reset()
    // Selisih 0: RPC menyimpan `matched` apa pun resolution-nya.
    if (diff === 0) return save(close, 'adjustment')
    setChoice(null)
    setStep('source')
  }

  function submit(close: () => void) {
    if (choice === 'adjustment') return save(close, 'adjustment')
    if (choice === 'expense' || choice === 'income') {
      close()
      navigate({ to: '/wallets/$walletId/reconcile/$kind', params: { walletId: wallet.id, kind: choice }, search: { actual } })
      return
    }
    if (choice === 'transfer') {
      close()
      navigate({ to: '/add', search: { kind: 'transfer', to: wallet.id, amount: diff } })
    }
  }

  return (
    <Sheet
      label={`Cocokkan saldo ${wallet.name}`}
      onClose={onClose}
      header={(close) =>
        step === 'input' ? (
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-extrabold">Cocokkan saldo {wallet.name}</h2>
            <button type="button" onClick={close} className="min-h-11 cursor-pointer text-base font-semibold">
              Batal
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col">
              <span className="text-sm text-muted-foreground">
                {wallet.name} · {diff < 0 ? 'kurang' : 'lebih'} {formatRupiah(Math.abs(diff))}
              </span>
              <h2 className="text-xl font-extrabold">Selisihnya dari mana?</h2>
            </div>
            <button type="button" onClick={() => setStep('input')} className="min-h-11 cursor-pointer text-base font-semibold">
              Ubah
            </button>
          </div>
        )
      }
    >
      {(close) =>
        step === 'input' ? (
          <InputStep
            wallet={wallet}
            digits={digits}
            onDigits={setDigits}
            onNext={() => next(close)}
            onLeave={onClose}
            pending={reconcile.isPending}
            error={error}
          />
        ) : (
          <SourceStep
            options={sourceOptions(diff, wallet.name, actual)}
            choice={choice}
            onChoice={setChoice}
            onSubmit={() => submit(close)}
            pending={reconcile.isPending}
            error={error}
          />
        )
      }
    </Sheet>
  )
}
