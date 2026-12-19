import { useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { icons } from '@/constants/icons'
import { getBudgetTotals, isCategoryInDanger } from '@/lib/budget'
import { cn } from '@/lib/cn'
import { formatDayMonth, formatWeekdayDayMonth } from '@/lib/date'
import { formatRupiah } from '@/lib/money'
import { budgetQueryOptions } from '../queries'
import type { BudgetData, BudgetRow } from '../types'

const { back: PrevIcon, next: NextIcon, payday: PaydayIcon } = icons

/** Anggaran (PRD bagian 9.3): sisa per pos siklus terpilih + pintu ke atur anggaran & gajian. */
export function BudgetScreen({ cycleId, currentCycleId }: { cycleId: string; currentCycleId: string }) {
  const { data } = useSuspenseQuery(budgetQueryOptions(cycleId, currentCycleId))
  const { cycle, rows, isCurrent } = data
  const totals = getBudgetTotals(rows)
  const flexible = rows.filter((r) => r.kind === 'flexible' && (r.budget > 0 || r.spent > 0))
  const fixed = rows.filter((r) => r.kind === 'fixed' && (r.budget > 0 || r.spent > 0))
  const salaryDue = isCurrent && !cycle.salaryConfirmedAt && data.today >= cycle.startsOn

  return (
    <div className="flex flex-col gap-3.5 py-6">
      <h1 className="text-2xl font-extrabold tracking-display">Anggaran</h1>

      <nav aria-label="Pilih siklus" className="flex items-center justify-between rounded-lg border border-border bg-surface p-1">
        <CycleLink cycleId={data.prevCycleId} label="Siklus sebelumnya">
          <PrevIcon size={20} aria-hidden />
        </CycleLink>
        <p className="text-center">
          <span className="block text-base font-extrabold">
            {formatDayMonth(cycle.startsOn)} – {formatDayMonth(cycle.endsOn)}
          </span>
          <span className="block text-xs font-semibold text-muted-foreground">{isCurrent ? 'Siklus ini' : 'Siklus lalu'}</span>
        </p>
        <CycleLink cycleId={data.nextCycleId} label="Siklus berikutnya">
          <NextIcon size={20} aria-hidden />
        </CycleLink>
      </nav>

      {salaryDue && (
        <Link to="/budget/salary" className="flex min-h-16 items-center gap-3 rounded-lg bg-warning-subtle px-4 py-3">
          <PaydayIcon size={20} aria-hidden className="shrink-0" />
          <span className="flex-1">
            <span className="block text-sm font-extrabold">Gaji udah masuk?</span>
            <span className="block text-sm text-muted-foreground">Konfirmasi biar saldo rekening gaji ikut nambah.</span>
          </span>
          <NextIcon size={20} aria-hidden className="shrink-0 text-muted-foreground" />
        </Link>
      )}

      <section aria-label="Total" className="rounded-lg border border-border bg-surface p-4">
        <p className="text-sm font-semibold text-muted-foreground">{totals.remaining < 0 ? 'Lewat' : 'Sisa'}</p>
        <p className={cn('text-3xl font-extrabold tracking-display tabular-nums', totals.remaining < 0 && 'text-danger')}>
          {formatRupiah(Math.abs(totals.remaining))}
        </p>
        <p className="mt-1 text-sm text-muted-foreground tabular-nums">
          Terpakai {formatRupiah(totals.spent)} dari {formatRupiah(totals.budget)}
        </p>
      </section>

      {flexible.length > 0 && (
        <Group title="Fleksibel">
          {flexible.map((row) => (
            <FlexibleRow key={row.categoryId} row={row} />
          ))}
        </Group>
      )}
      {fixed.length > 0 && (
        <Group title="Tetap">
          {fixed.map((row) => (
            <FixedRow key={row.categoryId} row={row} />
          ))}
        </Group>
      )}
      {flexible.length + fixed.length === 0 && (
        <p className="py-6 text-center text-sm text-muted-foreground">Belum ada anggaran di siklus ini.</p>
      )}

      {isCurrent && <Actions data={data} />}
    </div>
  )
}

function CycleLink({ cycleId, label, children }: { cycleId: string | null; label: string; children: ReactNode }) {
  if (!cycleId) return <span className="size-11" aria-hidden />
  return (
    <Link to="/budget" search={{ cycle: cycleId }} aria-label={label} className="flex size-11 items-center justify-center rounded-md">
      {children}
    </Link>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-xs font-bold tracking-wide text-muted-foreground uppercase">{title}</h2>
      <div className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">{children}</div>
    </section>
  )
}

function FlexibleRow({ row }: { row: BudgetRow }) {
  const danger = isCategoryInDanger(row)
  const ratio = row.budget > 0 ? Math.min(1, row.spent / row.budget) : 1
  return (
    <div className="flex flex-col gap-2 px-4 py-3">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold">{row.name}</span>
        <span className={cn('tabular-nums', danger ? 'font-bold text-danger' : 'text-muted-foreground')}>
          {row.remaining < 0 ? `lewat ${formatRupiah(-row.remaining)}` : formatRupiah(row.remaining)}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-track">
        <div className={cn('h-full rounded-full', danger ? 'bg-danger' : 'bg-primary')} style={{ width: `${ratio * 100}%` }} />
      </div>
      <p className="text-xs text-muted-foreground tabular-nums">
        {formatRupiah(row.spent)} dari {formatRupiah(row.budget)}
      </p>
    </div>
  )
}

/** Pos tetap: Lunas otomatis kalau terpakai ≥ anggaran. */
function FixedRow({ row }: { row: BudgetRow }) {
  const paid = row.budget > 0 && row.spent >= row.budget
  return (
    <div className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
      <span className="flex flex-col">
        <span className="text-sm font-semibold">{row.name}</span>
        <span className="text-xs text-muted-foreground tabular-nums">{formatRupiah(row.budget)}</span>
      </span>
      <span
        className={cn(
          'rounded-full px-2.5 py-1 text-xs font-bold',
          paid ? 'bg-success-subtle text-foreground' : 'bg-muted text-muted-foreground',
        )}
      >
        {paid ? 'Lunas' : row.dueDay ? `Bayar tgl ${row.dueDay}` : row.spent > 0 ? `Kurang ${formatRupiah(row.remaining)}` : 'Belum dibayar'}
      </span>
    </div>
  )
}

function Actions({ data }: { data: BudgetData }) {
  const { nextPayday, cycle } = data
  const planned = Object.keys(data.plan).length > 0
  return (
    <section className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
      <ActionLink to="/budget/plan" search={{ target: 'current' }} title="Ubah anggaran siklus ini" />
      <ActionLink
        to="/budget/plan"
        search={{ target: 'next' }}
        title="Atur anggaran siklus depan"
        hint={planned ? 'Udah diatur, dipakai pas gajian' : 'Kosong = salin dari siklus ini'}
      />
      {nextPayday && (
        <ActionLink
          to="/budget/payday"
          title="Gajian berikutnya"
          hint={`${formatWeekdayDayMonth(nextPayday.date)}${nextPayday.isOverride ? ' · diubah manual' : ''}`}
        />
      )}
      {cycle.salaryConfirmedAt && cycle.salaryAmount && (
        <div className="flex min-h-14 items-center justify-between px-4">
          <span className="text-sm font-semibold">Gaji siklus ini</span>
          <span className="text-sm font-bold tabular-nums">{formatRupiah(cycle.salaryAmount)}</span>
        </div>
      )}
    </section>
  )
}

type ActionLinkProps =
  | { to: '/budget/plan'; search: { target: 'current' | 'next' }; title: string; hint?: string }
  | { to: '/budget/payday'; search?: undefined; title: string; hint?: string }

function ActionLink({ title, hint, ...link }: ActionLinkProps) {
  return (
    <Link {...link} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
      <span className="flex flex-col">
        <span className="text-sm font-semibold">{title}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </span>
      <NextIcon size={20} aria-hidden className="shrink-0 text-muted-foreground" />
    </Link>
  )
}
