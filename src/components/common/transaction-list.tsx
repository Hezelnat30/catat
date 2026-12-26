import { Link } from '@tanstack/react-router'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/cn'
import { formatRupiah, formatSignedRupiah } from '@/lib/money'

type TransactionType = 'expense' | 'income' | 'transfer' | 'adjustment'

export type TransactionListRow = {
  id: string
  type: TransactionType
  /** Transfer `in` = setoran ke pos tabungan. */
  direction?: 'in' | 'out' | null
  title: string
  subtitle: string
  /** Nama rekening, tampil sebagai badge di bawah nominal. */
  badge?: string
  amount: number
}

const DOT_CLASS: Record<TransactionType, string> = {
  expense: 'bg-primary',
  income: 'bg-success',
  transfer: 'border-2 border-primary bg-surface',
  adjustment: 'border-2 border-muted-foreground bg-surface',
}

/** Titik jenis transaksi + garis penghubung, yang berhenti di baris pertama dan terakhir. */
function TimelineRail({ type }: { type: TransactionType }) {
  return (
    <span aria-hidden className="relative flex w-3 shrink-0 items-center justify-center self-stretch">
      <span className="absolute top-0 h-1/2 w-0.5 bg-primary/25 group-first:hidden" />
      <span className="absolute bottom-0 h-1/2 w-0.5 bg-primary/25 group-last:hidden" />
      <span className={cn('relative size-3 rounded-full', DOT_CLASS[type])} />
    </span>
  )
}

function TransactionAmount({ type, direction = null, amount }: Pick<TransactionListRow, 'type' | 'direction' | 'amount'>) {
  const isDeposit = type === 'transfer' && direction === 'in'
  const isIncoming = type === 'income' || isDeposit
  return (
    <span
      className={cn(
        'text-base font-bold tabular-nums',
        isIncoming && 'text-success',
        !isIncoming && type !== 'expense' && 'text-muted-foreground',
      )}
    >
      {isDeposit ? `+${formatRupiah(amount)}` : formatSignedRupiah(amount, type, direction)}
    </span>
  )
}

/** Kartu daftar transaksi bergaya timeline: Transaksi, detail rekening, dan detail pos. */
export function TransactionList({ items }: { items: TransactionListRow[] }) {
  return (
    <ul className="m-0 flex list-none flex-col rounded-[14px] border border-border bg-surface p-0">
      {items.map((item) => (
        <li key={item.id} className="group">
          <Link
            to="/transactions/$transactionId"
            params={{ transactionId: item.id }}
            className="flex min-h-16 items-center gap-3 px-4"
          >
            <TimelineRail type={item.type} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5 py-3">
              <span className="truncate text-base font-semibold">{item.title}</span>
              <span className="truncate text-sm text-muted-foreground">{item.subtitle}</span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-0.5">
              <TransactionAmount type={item.type} direction={item.direction} amount={item.amount} />
              {item.badge && <Badge className="max-w-28">{item.badge}</Badge>}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
