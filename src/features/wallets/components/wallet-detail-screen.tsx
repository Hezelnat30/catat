import { useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { icons } from '@/constants/icons'
import { TransactionFeed } from '@/features/transactions'
import { cn } from '@/lib/cn'
import { formatPeriod } from '@/lib/date'
import { formatRupiah } from '@/lib/money'
import { walletDetailQueryOptions } from '../queries'
import { ReconcileSheet } from './reconcile-sheet'

const BackIcon = icons.back
const ReconcileIcon = icons.reconcile

/** Detail rekening: saldo, masuk/keluar siklus ini, semua transaksinya (infinite scroll). */
export function WalletDetailScreen({ walletId, cycleId }: { walletId: string; cycleId: string }) {
  const { data } = useSuspenseQuery(walletDetailQueryOptions(walletId, cycleId))
  const [reconciling, setReconciling] = useState(false)

  return (
    <div className="flex flex-col gap-4 py-6">
      <header className="flex items-center gap-2">
        <Link to="/" aria-label="Kembali ke Beranda" className="-ml-2 flex size-11 items-center justify-center rounded-full">
          <BackIcon size={24} aria-hidden />
        </Link>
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
      </section>

      <h2 className="px-1 text-xs font-bold tracking-wide text-muted-foreground uppercase">Transaksi</h2>
      <TransactionFeed
        filter={{ walletId, type: null }}
        emptyTitle="Belum ada transaksi"
        emptyText="Transaksi rekening ini bakal muncul di sini."
      />

      {reconciling && <ReconcileSheet wallet={data} onClose={() => setReconciling(false)} />}
    </div>
  )
}
