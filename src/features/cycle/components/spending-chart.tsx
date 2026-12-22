import { formatDayMonth, formatWeekdayDayMonth } from '@/lib/date';
import { formatRupiah } from '@/lib/money';
import { type PointerEvent, useState } from 'react';

type Day = { date: string; amount: number }

const WIDTH = 320
const HEIGHT = 112
const PAD_TOP = 10
const PAD_BOTTOM = 6

/**
 * Garis pengeluaran per hari dalam siklus. Satu seri → tanpa legenda. Sumbu x = seluruh siklus,
 * garis berhenti di hari ini. Geser jari di grafik buat lihat nominal hari itu.
 */
export function SpendingChart({ days, today }: { days: Day[]; today: string }) {
  const [active, setActive] = useState<number | null>(null)
  const lastIndex = days.findIndex((d) => d.date === today)
  const shown = lastIndex >= 0 ? days.slice(0, lastIndex + 1) : days
  const max = Math.max(1, ...shown.map((d) => d.amount))
  const peakIndex = shown.reduce((best, d, i) => (d.amount > (shown[best]?.amount ?? 0) ? i : best), 0)
  const total = shown.reduce((sum, d) => sum + d.amount, 0)

  const step = days.length > 1 ? WIDTH / (days.length - 1) : WIDTH
  const x = (i: number) => i * step
  const y = (amount: number) => PAD_TOP + (1 - amount / max) * (HEIGHT - PAD_TOP - PAD_BOTTOM)
  const path = shown.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(d.amount).toFixed(1)}`).join(' ')

  function onPointer(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const index = Math.round(((event.clientX - box.left) / box.width) * (days.length - 1))
    setActive(Math.min(shown.length - 1, Math.max(0, index)))
  }

  if (total === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">Belum ada pengeluaran siklus ini.</p>
  }

  const focus = active ?? peakIndex
  const focusDay = shown[focus]
  const peakDay = shown[peakIndex]
  const first = days[0]
  const last = days[days.length - 1]
  if (!focusDay || !peakDay || !first || !last) return null

  return (
    <figure className="m-0 flex flex-col gap-2">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm" aria-live="polite">
        <span className="min-w-0 flex-1 text-muted-foreground">
          {active === null ? 'Paling boros' : formatWeekdayDayMonth(focusDay.date)}
          {active === null && ` · ${formatWeekdayDayMonth(focusDay.date)}`}
        </span>
        <span className="shrink-0 font-extrabold tabular-nums">{formatRupiah(focusDay.amount)}</span>
      </figcaption>
      <svg
        viewBox={`-4 0 ${WIDTH + 8} ${HEIGHT}`}
        className="h-28 w-full touch-pan-y overflow-visible"
        role="img"
        aria-label={`Pengeluaran per hari. Tertinggi ${formatWeekdayDayMonth(peakDay.date)}, ${formatRupiah(peakDay.amount)}.`}
        onPointerDown={onPointer}
        onPointerMove={(event) => event.buttons > 0 || event.pointerType === 'mouse' ? onPointer(event) : undefined}
        onPointerLeave={() => setActive(null)}
        onPointerUp={(event) => event.pointerType !== 'mouse' && setActive(null)}
      >
        {/* Grid tipis: garis dasar + setengah maksimum. */}
        <line x1={0} x2={WIDTH} y1={y(0)} y2={y(0)} className="stroke-border" strokeWidth={1} />
        <line x1={0} x2={WIDTH} y1={y(max / 2)} y2={y(max / 2)} className="stroke-border" strokeWidth={1} strokeDasharray="3 4" />
        <path d={path} fill="none" className="stroke-primary" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        <line x1={x(focus)} x2={x(focus)} y1={PAD_TOP - 4} y2={y(0)} className="stroke-muted-foreground/40" strokeWidth={1} />
        <circle cx={x(focus)} cy={y(focusDay.amount)} r={4.5} className="fill-primary stroke-surface" strokeWidth={2} />
      </svg>
      <div aria-hidden className="flex justify-between text-xs text-muted-foreground">
        <span>{formatDayMonth(first.date)}</span>
        <span>{formatDayMonth(last.date)}</span>
      </div>
      {/* Versi tabel buat pembaca layar. */}
      <table className="sr-only">
        <caption>Pengeluaran per hari siklus ini</caption>
        <tbody>
          {shown
            .filter((d) => d.amount > 0)
            .map((d) => (
              <tr key={d.date}>
                <th scope="row">{formatWeekdayDayMonth(d.date)}</th>
                <td>{formatRupiah(d.amount)}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </figure>
  )
}
