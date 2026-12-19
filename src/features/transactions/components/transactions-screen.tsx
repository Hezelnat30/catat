import { useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { EmptyState, Fab } from '@/components/common'
import { moneySummaryQueryOptions } from '@/features/cycle/queries'
import { cn } from '@/lib/cn'
import { formatJakartaTime, formatWeekdayDayMonth, toJakartaDate } from '@/lib/date'
import { formatRupiah, formatSignedRupiah } from '@/lib/money'
import { transactionsQueryOptions } from '../queries'
import type { TransactionListItem } from '../types'

type DayGroup = { date: string; items: TransactionListItem[]; expenseTotal: number }

function groupByJakartaDay(items: TransactionListItem[]): DayGroup[] {
  const groups = new Map<string, DayGroup>()
  for (const item of items) {
    const date = toJakartaDate(new Date(item.occurredAt))
    const group = groups.get(date) ?? { date, items: [], expenseTotal: 0 }
    group.items.push(item)
    if (item.type === 'expense') group.expenseTotal += item.amount
    groups.set(date, group)
  }
  return [...groups.values()]
}

/** Daftar transaksi per hari Jakarta + draft pending di atas (belum dihitung). */
export function TransactionsScreen({ cycleId, walletId }: { cycleId: string; walletId: string | null }) {
  const { data: summary } = useSuspenseQuery(moneySummaryQueryOptions(cycleId))
  const { data: transactions } = useSuspenseQuery(transactionsQueryOptions(walletId))
  const groups = groupByJakartaDay(transactions)
  const filters = [{ id: null, name: 'Semua' }, ...summary.wallets]

  return (
    <div className="flex flex-col gap-4 py-6">
      <h1 className="text-2xl font-extrabold tracking-display">Transaksi</h1>

      {summary.wallets.length > 1 && (
        <nav aria-label="Filter rekening" className="-mx-4 flex gap-2 overflow-x-auto px-4">
          {filters.map((filter) => (
            <Link
              key={filter.id ?? 'all'}
              to="/transaksi"
              search={filter.id ? { rekening: filter.id } : {}}
              aria-current={filter.id === walletId ? 'page' : undefined}
              className={cn(
                'flex h-9 shrink-0 items-center rounded-full border px-4 text-sm',
                filter.id === walletId
                  ? 'border-primary bg-primary font-bold text-on-brand'
                  : 'border-border bg-surface font-medium text-muted-foreground',
              )}
            >
              {filter.name}
            </Link>
          ))}
        </nav>
      )}

      {summary.drafts.length > 0 && (
        <section aria-labelledby="tx-drafts" className="flex flex-col gap-2">
          <h2 id="tx-drafts" className="mx-1 flex justify-between text-xs font-bold tracking-[0.06em] text-muted-foreground uppercase">
            <span>Perlu dicek · {summary.drafts.length}</span>
            <span>belum dihitung</span>
          </h2>
          <ul className="m-0 flex list-none flex-col rounded-[14px] border border-dashed border-input bg-surface p-0">
            {summary.drafts.map((draft) => (
              <li key={draft.id} className="border-b border-border last:border-b-0">
                <Link
                  to="/draft/$draftId"
                  params={{ draftId: draft.id }}
                  className="flex min-h-16 items-center justify-between gap-3 px-4 py-2.5"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-base font-semibold">
                      {draft.merchant ?? (draft.kind === 'transfer' ? 'Transfer' : 'Struk belum kebaca')}
                    </span>
                    <span className="truncate text-sm text-muted-foreground">
                      {[draft.categoryName, draft.walletName, formatJakartaTime(draft.occurredAt)].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <span className="shrink-0 text-base font-bold text-muted-foreground tabular-nums">
                    {draft.amount ? formatRupiah(draft.amount) : 'Rp?'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {groups.length === 0 ? (
        <EmptyState title="Belum ada transaksi">
          Back Tap di halaman struk, atau tap tombol + buat catat manual.
        </EmptyState>
      ) : (
        groups.map((group) => (
          <section key={group.date} aria-label={formatWeekdayDayMonth(group.date)} className="flex flex-col gap-2">
            <h2 className="mx-1 flex justify-between text-sm font-bold text-muted-foreground">
              <span>{formatWeekdayDayMonth(group.date)}</span>
              {group.expenseTotal > 0 && <span className="tabular-nums">−{formatRupiah(group.expenseTotal)}</span>}
            </h2>
            <ul className="m-0 flex list-none flex-col rounded-[14px] border border-border bg-surface p-0">
              {group.items.map((item) => (
                <li key={item.id} className="border-b border-border last:border-b-0">
                  <Link
                    to="/transaksi/$transactionId"
                    params={{ transactionId: item.id }}
                    className="flex min-h-16 items-center justify-between gap-3 px-4 py-2.5"
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-base font-semibold">{item.title}</span>
                      <span className="truncate text-sm text-muted-foreground">
                        {[item.categoryName, item.walletLabel, formatJakartaTime(item.occurredAt)].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <span
                      className={cn(
                        'shrink-0 text-base font-bold tabular-nums',
                        item.type === 'transfer' && 'text-muted-foreground',
                        item.type === 'income' && 'text-success',
                      )}
                    >
                      {formatSignedRupiah(item.amount, item.type)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      <Fab />
    </div>
  )
}
