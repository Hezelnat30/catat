import { useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { type ReactNode, useState } from 'react'
import { icons } from '@/constants/icons'
import type { CategoryKind } from '@/lib/budget'
import { cn } from '@/lib/cn'
import { formatPeriod, formatWeekdayDayMonth } from '@/lib/date'
import { formatRupiah } from '@/lib/money'
import { budgetQueryOptions } from '../queries'
import type { BudgetData, BudgetRow } from '../types'
import { GROUPS, Group, ModeAlert, SalarySplit, getRowTone } from './budget-parts'
import { NewCategorySheet } from './new-category-sheet'
import { PeriodSheet } from './period-sheet'
import { PlanForm } from './plan-form'

const { next: NextIcon, payday: PaydayIcon } = icons

export type BudgetView = 'current' | 'plan'

function sumByKind(items: { kind: CategoryKind; amount: number }[]): Record<CategoryKind, number> {
  const totals: Record<CategoryKind, number> = { fixed: 0, flexible: 0, saving: 0 }
  for (const item of items) totals[item.kind] += item.amount
  return totals
}

/**
 * Anggaran (PRD bagian 9.3). Satu halaman, tiga mode lewat tombol Periode:
 * siklus berjalan, Rencana siklus depan (form, disimpan sekaligus), dan Riwayat (cuma baca).
 */
export function BudgetScreen({ cycleId, currentCycleId, view }: { cycleId: string; currentCycleId: string; view: BudgetView }) {
  const { data } = useSuspenseQuery(budgetQueryOptions(cycleId, currentCycleId))
  const [picking, setPicking] = useState(false)
  const { cycle, isCurrent } = data
  const isPlan = isCurrent && view === 'plan' && !!data.planPeriod
  const salary = cycle.salaryAmount ?? data.lastSalary
  const period = isPlan && data.planPeriod ? formatPeriod(data.planPeriod.startsOn, data.planPeriod.endsOn) : formatPeriod(cycle.startsOn, cycle.endsOn)

  return (
    <div className="flex flex-col gap-3.5 py-6">
      <header className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-display">
            Anggaran
            {isPlan && <Badge tone="plan">Rencana</Badge>}
            {!isCurrent && <Badge tone="history">Riwayat</Badge>}
          </h1>
          <p className="text-sm font-medium text-muted-foreground">{period}</p>
        </div>
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setPicking(true)}
          className="flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-sm font-bold"
        >
          <PaydayIcon size={18} aria-hidden className="text-primary" />
          Periode
        </button>
      </header>
      {picking && (
        <PeriodSheet
          cycles={data.cycles}
          currentCycleId={currentCycleId}
          planPeriod={data.planPeriod}
          selected={isPlan ? { type: 'plan' } : { type: 'cycle', id: cycle.id }}
          onClose={() => setPicking(false)}
        />
      )}

      {isPlan ? (
        <>
          <ModeAlert>Susun dan simpan rencana anggaran untuk periode mendatang</ModeAlert>
          <PlanForm data={data} salary={salary} />
        </>
      ) : (
        <CycleView data={data} salary={salary} />
      )}
    </div>
  )
}

function Badge({ tone, children }: { tone: 'plan' | 'history'; children: ReactNode }) {
  return (
    <span
      className={cn(
        'rounded-full px-2 py-0.5 text-xs font-extrabold tracking-normal',
        tone === 'plan' ? 'bg-primary-subtle text-primary' : 'bg-muted text-muted-foreground',
      )}
    >
      {children}
    </span>
  )
}

function CycleView({ data, salary }: { data: BudgetData; salary: number | null }) {
  const { cycle, rows, isCurrent } = data
  const visible = rows.filter((r) => r.budget > 0 || r.spent > 0 || isCurrent)
  const salaryDue = isCurrent && !cycle.salaryConfirmedAt && data.today >= cycle.startsOn
  const totals = sumByKind(visible.map((r) => ({ kind: r.kind, amount: r.budget })))

  return (
    <>
      {!isCurrent && <ModeAlert>Kamu sedang melihat anggaran dari periode sebelumnya</ModeAlert>}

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

      <SalarySplit salary={salary} totals={totals} />

      {GROUPS.map((group) => {
        const items = visible.filter((r) => r.kind === group.kind)
        if (items.length === 0) return null
        return (
          <Group key={group.kind} title={group.title}>
            {items.map((row) => (
              <CategoryRow key={row.categoryId} row={row} cycleId={cycle.id} />
            ))}
          </Group>
        )
      })}
      {visible.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Belum ada anggaran di periode ini.</p>}

      {isCurrent && <Actions data={data} />}
    </>
  )
}

/** Baris pos: sisa di kanan, bar, "Terpakai/Terkumpul" + persen. Tap → detail pos. */
function CategoryRow({ row, cycleId }: { row: BudgetRow; cycleId: string }) {
  const saving = row.kind === 'saving'
  const tone = getRowTone(row.kind, row.budget, row.spent)
  const right =
    row.remaining < 0 ? `${saving ? 'lebih' : 'lewat'} ${formatRupiah(-row.remaining)}` : formatRupiah(row.remaining)
  return (
    <Link to="/budget/$categoryId" params={{ categoryId: row.categoryId }} search={{ cycle: cycleId }} className="flex flex-col gap-2 px-4 py-3">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0 truncate font-semibold">{row.name}</span>
        <span className={cn('shrink-0 font-bold tabular-nums', row.remaining < 0 && (saving ? 'text-success' : 'text-danger'))}>{right}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-track">
        <div className={cn('h-full rounded-full', tone.bar)} style={{ width: `${Math.min(100, tone.percent)}%` }} />
      </div>
      <div className="flex justify-between gap-3 text-xs text-muted-foreground">
        <span className="tabular-nums">
          {saving ? 'Terkumpul' : 'Terpakai'} {formatRupiah(row.spent)}
        </span>
        <span className={cn('font-bold tabular-nums', tone.text)}>{tone.percent}%</span>
      </div>
    </Link>
  )
}

function Actions({ data }: { data: BudgetData }) {
  const { nextPayday, cycle } = data
  const [adding, setAdding] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setAdding(true)}
        className="h-12 cursor-pointer rounded-lg border border-dashed border-input text-sm font-bold text-primary"
      >
        + Tambah pos
      </button>
      {adding && <NewCategorySheet cycleId={cycle.id} onClose={() => setAdding(false)} />}
      <section className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
        {nextPayday && (
          <Link to="/budget/payday" className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
            <span className="flex flex-col">
              <span className="text-sm font-semibold">Gajian berikutnya</span>
              <span className="text-xs text-muted-foreground">
                {formatWeekdayDayMonth(nextPayday.date)}
                {nextPayday.isOverride ? ' · diubah manual' : ''}
              </span>
            </span>
            <NextIcon size={20} aria-hidden className="shrink-0 text-muted-foreground" />
          </Link>
        )}
        {cycle.salaryConfirmedAt && cycle.salaryAmount && (
          <div className="flex min-h-14 items-center justify-between px-4">
            <span className="text-sm font-semibold">Gaji siklus ini</span>
            <span className="text-sm font-bold tabular-nums">{formatRupiah(cycle.salaryAmount)}</span>
          </div>
        )}
      </section>
    </>
  )
}

export { sumByKind }
