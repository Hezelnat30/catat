import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { showToast } from '@/components/ui/toast'
import { cn } from '@/lib/cn'
import { addDays, formatWeekdayDayMonth } from '@/lib/date'
import { budgetQueryOptions } from '../queries'
import { setNextPayday } from '../server/mutations'
import { BudgetHeader } from './budget-header'

const WEEKDAY = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

/** Pilihan tanggal: ±7 hari dari tanggal nominal, nggak sebelum hari ini / awal siklus. */
function getChoices(nominal: string, today: string, startsOn: string) {
  return Array.from({ length: 15 }, (_, i) => addDays(nominal, i - 7)).filter((d) => d >= today && d > startsOn)
}

/**
 * Gajian berikutnya maju/mundur manual (libur nasional nggak dideteksi otomatis). Akhir siklus
 * ikut geser; kalau dipilih hari ini, siklus baru langsung jalan.
 */
export function PaydayScreen({ cycleId }: { cycleId: string }) {
  const { data } = useSuspenseQuery(budgetQueryOptions(cycleId, cycleId))
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const router = useRouter()
  const nextPayday = data.nextPayday
  const [selected, setSelected] = useState(nextPayday?.date ?? '')

  const save = useMutation({
    mutationFn: (payDate: string | null) => setNextPayday({ data: payDate }),
    onSuccess: async (_, payDate) => {
      // Siklus bisa berganti (gajian = hari ini): buang cache siklus harian juga.
      queryClient.removeQueries({ queryKey: ['cycle'] })
      await queryClient.invalidateQueries()
      await router.invalidate()
      showToast({
        title: payDate ? `Gajian ${formatWeekdayDayMonth(payDate)}` : 'Gajian balik ke aturan biasa',
        description: 'Akhir siklus ikut disesuaikan.',
      })
      navigate({ to: '/budget' })
    },
  })

  if (!nextPayday) {
    return (
      <div className="flex flex-col gap-3.5 py-6">
        <BudgetHeader title="Gajian berikutnya" />
        <p className="text-sm text-muted-foreground">Tanggal gajian belum diatur.</p>
      </div>
    )
  }

  const choices = getChoices(nextPayday.nominal, data.today, data.cycle.startsOn)

  return (
    <div className="flex flex-col gap-3.5 py-6">
      <BudgetHeader title="Gajian berikutnya" subtitle={`Biasanya ${formatWeekdayDayMonth(nextPayday.nominal)}`} />
      <p className="text-sm text-muted-foreground">
        Kantor gajian lebih cepat atau telat karena libur? Pilih tanggal gaji masuk. Siklus ini selesai sehari sebelumnya, siklus
        baru mulai di tanggal itu.
      </p>

      <div role="radiogroup" aria-label="Tanggal gajian" className="grid grid-cols-5 gap-2">
        {choices.map((date) => {
          const day = new Date(`${date}T00:00:00Z`)
          const active = date === selected
          return (
            <button
              key={date}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={formatWeekdayDayMonth(date)}
              onClick={() => setSelected(date)}
              className={cn(
                'flex h-16 cursor-pointer flex-col items-center justify-center rounded-md border text-sm',
                active ? 'border-primary bg-primary font-bold text-on-brand' : 'border-border bg-surface',
                date === nextPayday.nominal && !active && 'border-primary',
              )}
            >
              <span className={cn('text-xs', active ? 'text-on-brand/80' : 'text-muted-foreground')}>{WEEKDAY[day.getUTCDay()]}</span>
              <span className="text-base font-bold tabular-nums">{day.getUTCDate()}</span>
            </button>
          )
        })}
      </div>

      {selected && (
        <p className="rounded-md bg-muted px-4 py-3 text-sm">
          Siklus ini selesai <strong>{formatWeekdayDayMonth(addDays(selected, -1))}</strong>. Siklus baru mulai{' '}
          <strong>{formatWeekdayDayMonth(selected)}</strong>.
        </p>
      )}

      {save.error && (
        <p role="alert" className="text-sm font-bold text-danger">
          {save.error.message}
        </p>
      )}

      <Button
        size="lg"
        disabled={!selected || selected === nextPayday.date || save.isPending}
        onClick={() => save.mutate(selected)}
        className="h-12 text-base font-bold"
      >
        {save.isPending ? 'Menyimpan…' : 'Simpan'}
      </Button>
      {nextPayday.isOverride && (
        <Button variant="ghost" disabled={save.isPending} onClick={() => save.mutate(null)} className="h-11">
          Balik ke aturan biasa
        </Button>
      )}
    </div>
  )
}
