import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { RupiahInput } from '@/components/forms'
import { Button } from '@/components/ui/button'
import { showToast } from '@/components/ui/toast'
import { cn } from '@/lib/cn'
import { formatDayMonth } from '@/lib/date'
import { formatRupiah, parseRupiahInput } from '@/lib/money'
import { invalidateMoneyQueries } from '@/lib/query'
import { budgetQueryOptions } from '../queries'
import { saveBudgets } from '../server/mutations'
import { BudgetHeader } from './budget-header'

type Target = 'current' | 'next'

function readTotal(form: HTMLFormElement) {
  let total = 0
  for (const [, value] of new FormData(form)) total += parseRupiahInput(String(value))
  return total
}

function BudgetHeaderSlot({ target, startsOn, endsOn }: { target: Target; startsOn: string; endsOn: string }) {
  return target === 'next' ? (
    <BudgetHeader title="Anggaran siklus depan" subtitle={`Mulai gajian ${formatDayMonth(endsOn)}`} />
  ) : (
    <BudgetHeader title="Anggaran siklus ini" subtitle={`${formatDayMonth(startsOn)} – ${formatDayMonth(endsOn)}`} />
  )
}

/** Atur anggaran per pos: siklus berjalan (langsung berlaku) atau rencana siklus depan. */
export function PlanScreen({ cycleId, target }: { cycleId: string; target: Target }) {
  const { data } = useSuspenseQuery(budgetQueryOptions(cycleId, cycleId))
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const hasPlan = Object.keys(data.plan).length > 0
  const rows = data.rows
  const initial = (categoryId: string, budget: number) =>
    target === 'next' && hasPlan ? (data.plan[categoryId] ?? 0) : budget
  const [total, setTotal] = useState(() => rows.reduce((sum, r) => sum + initial(r.categoryId, r.budget), 0))
  const salary = data.cycle.salaryAmount ?? data.lastSalary
  const unallocated = salary === null ? null : salary - total

  const save = useMutation({
    mutationFn: (items: { categoryId: string; amount: number }[]) =>
      saveBudgets({ data: { target, cycleId, items } }),
    onSuccess: async () => {
      await invalidateMoneyQueries(queryClient)
      showToast({ title: target === 'next' ? 'Rencana siklus depan tersimpan' : 'Anggaran siklus ini diperbarui' })
      navigate({ to: '/budget' })
    },
  })

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    save.mutate(rows.map((r) => ({ categoryId: r.categoryId, amount: parseRupiahInput(String(form.get(r.categoryId) ?? '')) })))
  }

  const groups = [
    { title: 'Tetap', items: rows.filter((r) => r.kind === 'fixed') },
    { title: 'Fleksibel', items: rows.filter((r) => r.kind === 'flexible') },
  ].filter((g) => g.items.length > 0)

  return (
    <form onSubmit={onSubmit} onInput={(event) => setTotal(readTotal(event.currentTarget))} className="flex flex-col gap-3.5 py-6">
      <BudgetHeaderSlot target={target} endsOn={data.cycle.endsOn} startsOn={data.cycle.startsOn} />

      {groups.map((group) => (
        <section key={group.title} className="flex flex-col gap-2">
          <h2 className="px-1 text-xs font-bold tracking-wide text-muted-foreground uppercase">{group.title}</h2>
          <div className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
            {group.items.map((row) => (
              <label key={row.categoryId} className="flex min-h-16 items-center justify-between gap-3 px-4 py-2">
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-semibold">{row.name}</span>
                  {target === 'next' && (
                    <span className="text-xs text-muted-foreground tabular-nums">terpakai siklus ini {formatRupiah(row.spent)}</span>
                  )}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="text-sm text-muted-foreground">Rp</span>
                  <RupiahInput name={row.categoryId} defaultValue={initial(row.categoryId, row.budget)} placeholder="0" className="w-32" />
                </span>
              </label>
            ))}
          </div>
        </section>
      ))}

      <section className="sticky bottom-[calc(env(safe-area-inset-bottom)+68px)] flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 shadow-sm">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Total anggaran</span>
          <span className="font-extrabold tabular-nums">{formatRupiah(total)}</span>
        </div>
        {unallocated !== null && (
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">{unallocated < 0 ? 'Lebih dari gaji' : 'Belum dialokasikan'}</span>
            <span className={cn('font-bold tabular-nums', unallocated < 0 && 'text-danger')}>{formatRupiah(Math.abs(unallocated))}</span>
          </div>
        )}
        {save.error && (
          <p role="alert" className="text-sm font-bold text-danger">
            {save.error.message}
          </p>
        )}
        <Button type="submit" size="lg" disabled={save.isPending} className="h-12 text-base font-bold">
          {save.isPending ? 'Menyimpan…' : 'Simpan'}
        </Button>
      </section>
    </form>
  )
}
