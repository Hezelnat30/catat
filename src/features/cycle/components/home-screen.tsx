import { useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { EmptyState, Fab } from '@/components/common'
import { cn } from '@/lib/cn'
import { getFlexibleRemaining, getSafeToSpendToday, isCategoryInDanger } from '@/lib/budget'
import { daysBetween, formatDayMonth } from '@/lib/date'
import { formatRupiah, formatRupiahCompact } from '@/lib/money'
import type { DraftSummary } from '@/features/transactions/types'
import { moneySummaryQueryOptions } from '../queries'

/** Beranda (PRD bagian 3.8 & 9.3). Draft pending tampil, tapi belum ikut dihitung. */
export function HomeScreen({ cycleId }: { cycleId: string }) {
  const { data } = useSuspenseQuery(moneySummaryQueryOptions(cycleId))
  const { cycle, today, spend, wallets, drafts, nextNominalPayday } = data

  const flexibleRemaining = getFlexibleRemaining(spend)
  const daysUntilPayday = Math.max(1, daysBetween(today, cycle.endsOn))
  const safeToday = getSafeToSpendToday(flexibleRemaining, daysUntilPayday)
  const isEarly = nextNominalPayday !== null && cycle.endsOn < nextNominalPayday
  const budgeted = spend.filter((c) => c.budget > 0 || c.spent > 0)

  return (
    <div className="flex flex-col gap-4 py-6">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Siklus ini</p>
          <h1 className="text-2xl font-extrabold tracking-display">
            {formatDayMonth(cycle.startsOn)} – {formatDayMonth(cycle.endsOn)}
          </h1>
        </div>
        {isEarly && (
          <span className="mt-1 rounded-full bg-warning-subtle px-2.5 py-1 text-xs font-bold">
            Gajian maju {formatDayMonth(cycle.endsOn)}
          </span>
        )}
      </header>

      <section aria-label="Aman dipakai hari ini" className="rounded-xl bg-primary p-5 text-on-brand">
        <p className="text-sm font-semibold text-on-brand/80">Aman dipakai hari ini</p>
        <p className="mt-1 text-4xl font-extrabold tracking-display tabular-nums">{formatRupiah(safeToday)}</p>
        <p className="mt-2 text-sm text-on-brand/80">
          Sisa fleksibel {formatRupiah(flexibleRemaining)} · {daysUntilPayday} hari lagi gajian
        </p>
      </section>

      {drafts[0] && <DraftBanner drafts={[drafts[0], ...drafts.slice(1)]} />}

      <section aria-label="Saldo rekening" className="grid grid-cols-2 gap-2.5">
        {wallets.map((wallet) => (
          <div key={wallet.id} className="rounded-lg border border-border bg-surface p-3.5">
            <p className="text-sm font-semibold text-muted-foreground">{wallet.name}</p>
            <p
              className={cn(
                'mt-1 text-lg font-extrabold tabular-nums',
                wallet.balance < 0 && 'text-danger',
              )}
            >
              {formatRupiah(wallet.balance)}
            </p>
          </div>
        ))}
      </section>

      <section aria-labelledby="home-budget" className="rounded-lg border border-border bg-surface p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="home-budget" className="text-base font-extrabold">
            Anggaran
          </h2>
          <Link to="/anggaran" className="text-sm font-bold text-primary">
            Lihat semua
          </Link>
        </div>
        {budgeted.length > 0 ? (
          <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
            {budgeted.map((category) => {
              const danger = isCategoryInDanger(category)
              const ratio = category.budget > 0 ? Math.min(1, category.spent / category.budget) : 1
              return (
                <li key={category.categoryId} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-semibold">{category.name}</span>
                    <span className={cn('tabular-nums', danger ? 'font-bold text-danger' : 'text-muted-foreground')}>
                      sisa {formatRupiahCompact(category.remaining)}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-track">
                    <div
                      className={cn('h-full rounded-full', danger ? 'bg-danger' : 'bg-primary')}
                      style={{ width: `${ratio * 100}%` }}
                    />
                  </div>
                </li>
              )
            })}
          </ul>
        ) : (
          <EmptyState title="Belum ada anggaran">Atur nominal tiap pos di halaman Anggaran.</EmptyState>
        )}
      </section>

      <Fab />
    </div>
  )
}

function DraftBanner({ drafts }: { drafts: [DraftSummary, ...DraftSummary[]] }) {
  const names = drafts.map((d) => d.merchant ?? (d.kind === 'transfer' ? 'Transfer' : 'Struk')).join(', ')
  return (
    <Link
      to="/draft/$draftId"
      params={{ draftId: drafts[0].id }}
      className="flex items-center gap-3 rounded-lg bg-primary-subtle p-3.5"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-extrabold text-on-brand">
        {drafts.length}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-sm font-bold">Draft perlu dicek · belum dihitung</span>
        <span className="truncate text-sm text-muted-foreground">{names}</span>
      </span>
    </Link>
  )
}
