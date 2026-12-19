import { useSuspenseInfiniteQuery, useSuspenseQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { EmptyState, Fab } from '@/components/common'
import { Select } from '@/components/ui/select'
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
type TypeFilter = 'expense' | 'income' | null

export function TransactionsScreen({ cycleId, walletId, type }: { cycleId: string; walletId: string | null; type: TypeFilter }) {
  const { data: summary } = useSuspenseQuery(moneySummaryQueryOptions(cycleId))
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError } = useSuspenseInfiniteQuery(
    transactionsQueryOptions({ walletId, type }),
  )
  const transactions = data.pages.flatMap((page) => page.items)
  const groups = groupByJakartaDay(transactions)
  const navigate = useNavigate()

  return (
    <div className="flex flex-col gap-4 py-6">
      <h1 className="text-2xl font-extrabold tracking-display">Transaksi</h1>
      {/* Filter: select native biar rapi berapa pun jumlah rekeningnya. Dua-duanya bisa digabung. */}
      <div className="flex gap-2">
        <Select
          aria-label="Filter jenis"
          value={type ?? ''}
          onChange={(event) => {
            const value = event.currentTarget.value
            navigate({
              to: '/transactions',
              search: (prev) => ({ ...prev, type: value === 'expense' || value === 'income' ? value : undefined }),
            })
          }}
          className="h-10 text-sm"
        >
          <option value="">Semua jenis</option>
          <option value="expense">Pengeluaran</option>
          <option value="income">Pemasukan</option>
        </Select>
        {summary.wallets.length > 1 && (
          <Select
            aria-label="Filter rekening"
            value={walletId ?? ''}
            onChange={(event) => {
              const id = event.currentTarget.value
              navigate({ to: '/transactions', search: (prev) => ({ ...prev, wallet: id || undefined }) })
            }}
            className="h-10 text-sm"
          >
            <option value="">Semua rekening</option>
            {summary.wallets.map((wallet) => (
              <option key={wallet.id} value={wallet.id}>
                {wallet.name}
              </option>
            ))}
          </Select>
        )}
      </div>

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

      {hasNextPage && (
        <LoadMore
          loading={isFetchingNextPage}
          failed={isFetchNextPageError}
          onLoad={() => {
            if (!isFetchingNextPage) void fetchNextPage()
          }}
        />
      )}

      <Fab />
    </div>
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
