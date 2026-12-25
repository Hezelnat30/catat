import { type PointerEvent, useId, useState } from 'react'
import { useMoneyFormatter } from '@/hooks/use-amount-hidden'
import { formatDayMonth, formatWeekdayDayMonth } from '@/lib/date'

type Day = { date: string; amount: number }

const WIDTH = 320
const HEIGHT = 112
const PAD_TOP = 10
const PAD_BOTTOM = 6

type Point = [x: number, y: number]

/**
 * Path kurva halus lewat semua titik (monotone cubic, Fritsch–Carlson, seperti `curveMonotoneX`
 * d3). Monotone dipilih, bukan Catmull-Rom: kurva nggak pernah melewati titik tetangganya, jadi
 * hari tanpa pengeluaran tetap nempel di garis dasar, nggak "minus" di bawah nol.
 */
function smoothPath(points: Point[]): string {
  const n = points.length
  const first = points[0]
  if (!first) return ''
  const start = `M${first[0].toFixed(1)},${first[1].toFixed(1)}`
  if (n === 1) return start

  const slopes: number[] = []
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = points[i] as Point
    const [x1, y1] = points[i + 1] as Point
    slopes.push((y1 - y0) / (x1 - x0))
  }
  const tangents = points.map((_, i) => {
    const before = slopes[i - 1]
    const after = slopes[i]
    if (before === undefined) return after ?? 0
    if (after === undefined) return before
    return before * after <= 0 ? 0 : (before + after) / 2
  })
  // Batasi tangen supaya kurva nggak melenceng melewati titik (syarat monoton).
  slopes.forEach((slope, i) => {
    if (slope === 0) {
      tangents[i] = 0
      tangents[i + 1] = 0
      return
    }
    const a = (tangents[i] ?? 0) / slope
    const b = (tangents[i + 1] ?? 0) / slope
    const length = Math.hypot(a, b)
    if (length > 3) {
      tangents[i] = (3 / length) * a * slope
      tangents[i + 1] = (3 / length) * b * slope
    }
  })

  let d = start
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = points[i] as Point
    const [x1, y1] = points[i + 1] as Point
    const h = (x1 - x0) / 3
    const c1y = y0 + (tangents[i] ?? 0) * h
    const c2y = y1 - (tangents[i + 1] ?? 0) * h
    d += ` C${(x0 + h).toFixed(1)},${c1y.toFixed(1)} ${(x1 - h).toFixed(1)},${c2y.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`
  }
  return d
}

/**
 * Garis pengeluaran per hari dalam siklus. Satu seri → tanpa legenda. Sumbu x = seluruh siklus,
 * garis berhenti di hari ini. Geser jari di grafik buat lihat nominal hari itu.
 */
export function SpendingChart({ days, today }: { days: Day[]; today: string }) {
  const [active, setActive] = useState<number | null>(null)
  const money = useMoneyFormatter()
  // id unik per instance: id gradient SVG bersifat global di dokumen.
  const gradientId = useId()
  const lastIndex = days.findIndex((d) => d.date === today)
  const shown = lastIndex >= 0 ? days.slice(0, lastIndex + 1) : days
  const max = Math.max(1, ...shown.map((d) => d.amount))
  const peakIndex = shown.reduce((best, d, i) => (d.amount > (shown[best]?.amount ?? 0) ? i : best), 0)
  const total = shown.reduce((sum, d) => sum + d.amount, 0)

  const step = days.length > 1 ? WIDTH / (days.length - 1) : WIDTH
  const x = (i: number) => i * step
  const y = (amount: number) => PAD_TOP + (1 - amount / max) * (HEIGHT - PAD_TOP - PAD_BOTTOM)
  const path = smoothPath(shown.map((d, i): Point => [x(i), y(d.amount)]))
  // Area di bawah garis buat gradasi: ikuti kurva, lalu turun ke garis dasar dan tutup.
  const area = `${path} L${x(shown.length - 1).toFixed(1)},${y(0).toFixed(1)} L0,${y(0).toFixed(1)} Z`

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
    <figure className="m-0 flex flex-col gap-2 select-none [-webkit-touch-callout:none]">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm" aria-live="polite">
        <span className="min-w-0 flex-1 text-muted-foreground">
          {active === null ? 'Paling boros' : formatWeekdayDayMonth(focusDay.date)}
          {active === null && ` · ${formatWeekdayDayMonth(focusDay.date)}`}
        </span>
        <span className="shrink-0 font-extrabold tabular-nums">{money(focusDay.amount)}</span>
      </figcaption>
      <svg
        viewBox={`-4 0 ${WIDTH + 8} ${HEIGHT}`}
        className="h-28 w-full touch-pan-y overflow-visible"
        role="img"
        aria-label={`Pengeluaran per hari. Tertinggi ${formatWeekdayDayMonth(peakDay.date)}, ${money(peakDay.amount)}.`}
        onPointerDown={onPointer}
        onPointerMove={(event) => event.buttons > 0 || event.pointerType === 'mouse' ? onPointer(event) : undefined}
        onPointerLeave={() => setActive(null)}
        onPointerUp={(event) => event.pointerType !== 'mouse' && setActive(null)}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" className="[stop-color:var(--color-primary)]" stopOpacity={0.28} />
            <stop offset="100%" className="[stop-color:var(--color-primary)]" stopOpacity={0} />
          </linearGradient>
        </defs>
        {/* Grid tipis: garis dasar + setengah maksimum. */}
        <line x1={0} x2={WIDTH} y1={y(0)} y2={y(0)} className="stroke-border" strokeWidth={1} />
        <line x1={0} x2={WIDTH} y1={y(max / 2)} y2={y(max / 2)} className="stroke-border" strokeWidth={1} strokeDasharray="3 4" />
        <path d={area} fill={`url(#${gradientId})`} stroke="none" />
        <path d={path} fill="none" className="stroke-primary" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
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
                <td>{money(d.amount)}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </figure>
  )
}
