import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { icons } from '@/constants/icons'
import { TransactionFeed } from '@/features/transactions'
import { useGoBack } from '@/hooks/use-go-back'
import { cn } from '@/lib/cn'
import { formatJakartaDayMonth, formatPeriod } from '@/lib/date'
import { formatRupiah, formatRupiahDiff } from '@/lib/money'
import { walletDetailQueryOptions } from '../queries'
import type { WalletDetail } from '../types'
import { ReconcileSheet } from './reconcile-sheet'

const BackIcon = icons.back
const NextIcon = icons.next
const CloseIcon = icons.close
const ReconcileIcon = icons.reconcile

/** Baris "Terakhir dicocokkan 20 Des · selisih −Rp45.000 ›" → riwayat cocokkan. */
function LastReconciledRow({ wallet }: { wallet: WalletDetail }) {
  const last = wallet.lastReconciliation
  return (
    <Link
      to="/wallets/$walletId/reconciliations"
      params={{ walletId: wallet.id }}
      className="-mx-4 -mb-4 flex min-h-11 items-center justify-between gap-2 border-t border-border px-4 py-3 text-sm"
    >
      {last ? (
        <span>
          <span className="text-muted-foreground">Terakhir dicocokkan</span> {formatJakartaDayMonth(last.createdAt)} ·{' '}
          {last.diff === 0 ? 'udah cocok' : `selisih ${formatRupiahDiff(last.diff)}`}
        </span>
      ) : (
        <span className="text-muted-foreground">Belum pernah dicocokkan</span>
      )}
      <NextIcon size={18} aria-hidden className="shrink-0" />
    </Link>
  )
}

/**
 * Detail rekening: saldo, Cocokkan saldo, masuk/keluar siklus ini, semua transaksinya
 * (infinite scroll). `since` = filter "sejak dicocokkan" dari sheet cocokkan.
 */
export function WalletDetailScreen({ walletId, cycleId, since }: { walletId: string; cycleId: string; since: string | null }) {
  const { data } = useSuspenseQuery(walletDetailQueryOptions(walletId, cycleId))
  const [reconciling, setReconciling] = useState(false)
  const navigate = useNavigate()
  // Balik ke asal (Beranda, Pengaturan → Rekening, Transaksi), bukan selalu Beranda.
  const goBack = useGoBack(() => navigate({ to: '/' }))

  return (
    <div className="flex flex-col gap-4 py-6">
      <header className="flex items-center gap-2">
        <button
          type="button"
          onClick={goBack}
          aria-label="Kembali"
          className="-ml-2 flex size-11 cursor-pointer items-center justify-center rounded-full"
        >
          <BackIcon size={24} aria-hidden />
        </button>
        <div>
          <h1 className="text-xl font-extrabold">{data.name}</h1>
          <p className="text-sm text-muted-foreground">{data.kind === 'savings' ? 'Rekening tabungan' : 'Rekening'}</p>
        </div>
      </header>

      <section className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
        <div className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-muted-foreground">Saldo</span>
          <span className={cn('text-3xl font-extrabold tracking-display tabular-nums', data.balance < 0 && 'text-danger')}>
            {formatRupiah(data.balance)}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setReconciling(true)}
          className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md bg-surface text-base font-bold shadow-[inset_0_0_0_1px_var(--color-input)]"
        >
          <ReconcileIcon size={20} aria-hidden />
          Cocokkan saldo
        </button>
        <div className="grid grid-cols-2 gap-3 border-t border-border pt-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">Masuk siklus ini</span>
            <span className="text-base font-bold text-success tabular-nums">+{formatRupiah(data.moneyIn)}</span>
          </div>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">Keluar siklus ini</span>
            <span className="text-base font-bold tabular-nums">−{formatRupiah(data.moneyOut)}</span>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">{formatPeriod(data.cycle.startsOn, data.cycle.endsOn)}</p>
        <LastReconciledRow wallet={data} />
      </section>

      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">Transaksi</h2>
        {since && (
          <Link
            to="/wallets/$walletId"
            params={{ walletId }}
            search={{}}
            aria-label="Hapus filter sejak tanggal"
            className="flex min-h-11 items-center gap-1 rounded-full text-sm font-bold"
          >
            Sejak {formatJakartaDayMonth(since)}
            <CloseIcon size={16} aria-hidden />
          </Link>
        )}
      </div>
      <TransactionFeed
        filter={{ walletId, type: null, since }}
        emptyTitle={since ? 'Belum ada transaksi sejak itu' : 'Belum ada transaksi'}
        emptyText="Transaksi rekening ini bakal muncul di sini."
      />

      {reconciling && <ReconcileSheet wallet={data} onClose={() => setReconciling(false)} />}
    </div>
  )
}
