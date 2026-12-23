import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { EmptyState } from '@/components/common'
import { icons } from '@/constants/icons'
import { useGoBack } from '@/hooks/use-go-back'
import { cn } from '@/lib/cn'
import { formatJakartaShort } from '@/lib/date'
import { formatRupiah, formatRupiahDiff } from '@/lib/money'
import { reconciliationsQueryOptions } from '../queries'
import type { ReconciliationItem } from '../types'

const BackIcon = icons.back
const NextIcon = icons.next

function outcomeLabel(item: ReconciliationItem): string {
  switch (item.outcome) {
    case 'matched':
      return 'Udah cocok'
    case 'expense':
      return item.categoryName ? `Lupa dicatat · ${item.categoryName}` : 'Lupa dicatat'
    case 'income':
      return 'Pemasukan'
    case 'adjustment':
      return 'Penyesuaian'
    case 'undone':
      return 'Diurungkan'
  }
}

function ReconciliationRow({ item }: { item: ReconciliationItem }) {
  const undone = item.outcome === 'undone'
  const content = (
    <>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cn('truncate text-base font-semibold', undone && 'text-muted-foreground line-through')}>
          {outcomeLabel(item)}
        </span>
        <span className="truncate text-xs text-muted-foreground tabular-nums">
          {formatJakartaShort(item.createdAt)} · {formatRupiah(item.appBalance)} → {formatRupiah(item.actualBalance)}
        </span>
      </span>
      <span className={cn('shrink-0 text-base font-bold tabular-nums', undone && 'text-muted-foreground')}>
        {formatRupiahDiff(item.diff)}
      </span>
    </>
  )

  // Baris yang masih punya transaksi bisa di-tap ke detail transaksinya.
  if (item.transactionId) {
    return (
      <Link
        to="/transactions/$transactionId"
        params={{ transactionId: item.transactionId }}
        className="flex min-h-16 items-center gap-3 px-4 py-2.5"
      >
        {content}
        <NextIcon size={18} aria-hidden className="shrink-0 text-muted-foreground" />
      </Link>
    )
  }
  return <div className="flex min-h-16 items-center gap-3 px-4 py-2.5">{content}</div>
}

/** Riwayat cocokkan per rekening (PRD bagian 3.9): read-only, yang diurungkan tetap tampil. */
export function ReconciliationsScreen({ walletId }: { walletId: string }) {
  const { data } = useSuspenseQuery(reconciliationsQueryOptions(walletId))
  const navigate = useNavigate()
  const goBack = useGoBack(() => navigate({ to: '/wallets/$walletId', params: { walletId }, replace: true }))

  return (
    <div className="flex flex-col gap-4 py-6">
      <header className="flex items-center gap-2">
        <button
          type="button"
          onClick={goBack}
          aria-label={`Kembali ke ${data.walletName}`}
          className="-ml-2 flex size-11 cursor-pointer items-center justify-center rounded-full"
        >
          <BackIcon size={24} aria-hidden />
        </button>
        <div>
          <h1 className="text-xl font-extrabold">Riwayat cocokkan</h1>
          <p className="text-sm text-muted-foreground">{data.walletName}</p>
        </div>
      </header>

      {data.items.length === 0 ? (
        <EmptyState title="Belum pernah dicocokkan">
          Tap Cocokkan saldo di detail rekening kalau saldo di Catat beda sama app bank.
        </EmptyState>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 rounded-[14px] border border-border bg-surface p-4">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm text-muted-foreground">Dicocokkan</span>
              <strong className="text-2xl font-extrabold tabular-nums">{data.items.length}x</strong>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-sm text-muted-foreground">Selisih tak tercatat</span>
              <strong className="text-2xl font-extrabold tracking-display tabular-nums">{formatRupiahDiff(data.unrecordedTotal)}</strong>
            </div>
            <p className="col-span-2 text-sm text-muted-foreground">
              Cuma dari penyesuaian yang nggak diurungkan. Lupa dicatat udah masuk pos.
            </p>
          </section>

          <ul className="m-0 flex list-none flex-col rounded-[14px] border border-border bg-surface p-0">
            {data.items.map((item) => (
              <li key={item.id} className="border-b border-border last:border-b-0">
                <ReconciliationRow item={item} />
              </li>
            ))}
          </ul>
          <p className="px-1 text-sm text-muted-foreground">Riwayat nggak bisa diedit. Yang diurungkan tetap tampil sebagai jejak.</p>
        </>
      )}
    </div>
  )
}
