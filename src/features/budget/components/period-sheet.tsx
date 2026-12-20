import { useNavigate } from '@tanstack/react-router'
import { Sheet } from '@/components/ui/sheet'
import { icons } from '@/constants/icons'
import { cn } from '@/lib/cn'
import { formatPeriod } from '@/lib/date'
import type { BudgetData } from '../types'

const CheckIcon = icons.success

type Selected = { type: 'plan' } | { type: 'cycle'; id: string }

/** Pilih periode: Rencana (siklus depan) paling atas, lalu siklus berjalan & yang lalu. */
export function PeriodSheet({
  cycles,
  currentCycleId,
  planPeriod,
  selected,
  onClose,
}: {
  cycles: BudgetData['cycles']
  currentCycleId: string
  planPeriod: BudgetData['planPeriod']
  selected: Selected
  onClose: () => void
}) {
  const navigate = useNavigate()
  const options = [
    ...(planPeriod ? [{ key: 'plan', label: formatPeriod(planPeriod.startsOn, planPeriod.endsOn), badge: 'Rencana', search: { view: 'plan' as const } }] : []),
    ...cycles
      .filter((c) => c.startsOn <= (cycles.find((x) => x.id === currentCycleId)?.startsOn ?? c.startsOn))
      .map((c) => ({
        key: c.id,
        label: formatPeriod(c.startsOn, c.endsOn),
        badge: c.id === currentCycleId ? 'Sekarang' : null,
        search: c.id === currentCycleId ? {} : { cycle: c.id },
      })),
  ]
  const selectedKey = selected.type === 'plan' ? 'plan' : selected.id

  return (
    <Sheet label="Pilih periode" onClose={onClose} header={<h2 className="text-xl font-extrabold">Pilih periode</h2>}>
      {(close) => (
        <ul className="m-0 flex list-none flex-col overflow-hidden rounded-[14px] border border-border bg-surface p-0">
          {options.map((option) => {
            const active = option.key === selectedKey
            return (
              <li key={option.key} className="border-b border-border last:border-b-0">
                <button
                  type="button"
                  aria-current={active}
                  onClick={() => {
                    close()
                    navigate({ to: '/budget', search: option.search })
                  }}
                  className={cn('flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 px-4 text-left', active && 'bg-primary-subtle')}
                >
                  <span className="flex items-center gap-2 text-base font-semibold">
                    {option.label}
                    {option.badge && (
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-xs font-extrabold',
                          option.badge === 'Sekarang' ? 'bg-primary text-on-brand' : 'bg-muted text-primary',
                        )}
                      >
                        {option.badge}
                      </span>
                    )}
                  </span>
                  {active && <CheckIcon size={20} aria-hidden className="text-primary" />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Sheet>
  )
}
