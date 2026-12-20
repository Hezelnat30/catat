import { useSuspenseInfiniteQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { EmptyState } from '@/components/common'
import { cn } from '@/lib/cn'
import { formatJakartaTime, formatWeekdayDayMonth, toJakartaDate } from '@/lib/date'
import { formatRupiah, formatSignedRupiah } from '@/lib/money'
import { transactionsQueryOptions } from '../queries'
import type { TransactionFilter } from '../server/get-transactions'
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

/** Daftar transaksi per hari Jakarta + infinite scroll. Dipakai halaman Transaksi & detail rekening. */
export function TransactionFeed({ filter, emptyTitle, emptyText }: { filter: TransactionFilter; emptyTitle: string; emptyText: string }) {
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError } = useSuspenseInfiniteQuery(
    transactionsQueryOptions(filter),
  )
  const groups = groupByJakartaDay(data.pages.flatMap((page) => page.items))

  return (
    <>
      {groups.length === 0 ? (
        <EmptyState title={emptyTitle}>{emptyText}</EmptyState>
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
                    to="/transactions/$transactionId"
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
                        (item.type === 'transfer' || item.type === 'adjustment') && 'text-muted-foreground',
                        item.type === 'income' && 'text-success',
                      )}
                    >
                      {formatSignedRupiah(item.amount, item.type, item.direction)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      {hasNextPage && (
        <LoadMore
          loading={isFetchingNextPage}
          failed={isFetchNextPageError}
          onLoad={() => {
            if (!isFetchingNextPage) void fetchNextPage()
          }}
        />
      )}
    </>
  )
}

/**
 * Pemicu halaman berikutnya saat mendekati bawah layar (IntersectionObserver). Tombolnya tetap
 * ada buat fallback dan pembaca layar. useEffect di sini memang sinkronisasi ke API browser.
 */
function LoadMore({ loading, failed, onLoad }: { loading: boolean; failed: boolean; onLoad: () => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  const onLoadRef = useRef(onLoad)
  onLoadRef.current = onLoad

  useEffect(() => {
    const node = ref.current
    if (!node || failed) return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) onLoadRef.current()
    }, { rootMargin: '400px 0px' })
    observer.observe(node)
    return () => observer.disconnect()
  }, [failed])

  return (
    <button
      ref={ref}
      type="button"
      onClick={onLoad}
      disabled={loading}
      className="mx-auto h-11 cursor-pointer px-4 text-sm font-bold text-primary disabled:text-muted-foreground"
    >
      {loading ? 'Memuat…' : failed ? 'Gagal memuat. Coba lagi' : 'Muat lagi'}
    </button>
  )
}
