import { useSuspenseInfiniteQuery } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { EmptyState, TransactionList } from '@/components/common'
import { formatWeekdayDayMonth, toJakartaDate } from '@/lib/date'
import { formatRupiah } from '@/lib/money'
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
            <TransactionList
              items={group.items.map((item) => {
                const isTransfer = item.type === 'transfer'
                return {
                  id: item.id,
                  type: item.type,
                  direction: item.direction,
                  title: item.title,
                  subtitle: isTransfer ? item.walletLabel : (item.categoryName ?? 'Tanpa pos'),
                  // Satu rekening = badge-nya cuma pengulangan. Transfer sudah menyebut dua rekeningnya.
                  badge: isTransfer || filter.walletId ? undefined : item.walletLabel,
                  amount: item.amount,
                }
              })}
            />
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
