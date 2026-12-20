import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { CategoryKind } from '@/lib/budget'
import { cn } from '@/lib/cn'
import { formatRupiah } from '@/lib/money'

export const GROUPS: { kind: CategoryKind; title: string; legend: string }[] = [
  { kind: 'fixed', title: 'Pengeluaran utama', legend: 'Utama' },
  { kind: 'flexible', title: 'Pengeluaran sekunder', legend: 'Sekunder' },
  { kind: 'saving', title: 'Tabungan', legend: 'Tabungan' },
]

const SEGMENT: Record<CategoryKind, string> = {
  fixed: 'bg-primary text-on-brand',
  flexible: 'bg-warning text-warning-foreground',
  saving: 'bg-success text-on-brand',
}

/** Label persen di dalam bar cuma kalau potongannya cukup lebar. */
const MIN_LABEL_PERCENT = 8

/**
 * Pembagian gaji ke Utama / Sekunder / Tabungan. Persen di dalam bar, nominal exact di legend
 * (list kiri-kanan, aman buat angka panjang). Sisa gaji yang belum dibagi = ujung bar abu-abu.
 * Tanpa gaji: persen disembunyikan, dasarnya total anggaran.
 */
export function SalarySplit({ salary, totals }: { salary: number | null; totals: Record<CategoryKind, number> }) {
  const parts = GROUPS.filter((g) => totals[g.kind] > 0)
  const total = parts.reduce((sum, g) => sum + totals[g.kind], 0)
  const base = salary && salary > 0 ? Math.max(salary, total) : total
  const over = salary && salary > 0 ? total - salary : 0
  if (base <= 0) return null
  const hasSalary = !!salary && salary > 0
  const title = hasSalary ? `${formatRupiah(salary)} dibagi ke` : `Total anggaran ${formatRupiah(total)}`

  return (
    <section aria-label={title} className="flex flex-col gap-2.5 rounded-lg border border-border bg-surface p-4">
      <p className="text-sm font-bold tabular-nums">{title}</p>
      <div
        role="img"
        aria-label={parts.map((g) => `${g.legend} ${Math.round((totals[g.kind] / base) * 100)} persen`).join(', ')}
        className="flex h-6 gap-0.5 overflow-hidden rounded-md bg-track"
      >
        {parts.map((g) => {
          const percent = (totals[g.kind] / base) * 100
          return (
            <div
              key={g.kind}
              className={cn('flex items-center justify-center text-xs font-extrabold', SEGMENT[g.kind])}
              style={{ width: `${percent}%` }}
            >
              {hasSalary && percent >= MIN_LABEL_PERCENT ? `${Math.round(percent)}%` : ''}
            </div>
          )
        })}
      </div>
      <ul className="m-0 flex list-none flex-col p-0">
        {parts.map((g) => (
          <li key={g.kind} className="flex min-h-7 items-center gap-2 text-sm">
            <span className={cn('size-2.5 shrink-0 rounded-[3px]', SEGMENT[g.kind])} aria-hidden />
            <span className="flex-1 font-semibold">{g.legend}</span>
            <span className="font-extrabold tabular-nums">{formatRupiah(totals[g.kind])}</span>
          </li>
        ))}
      </ul>
      {over > 0 && <p className="text-sm font-bold text-danger tabular-nums">Anggaran lebih {formatRupiah(over)} dari gaji</p>}
    </section>
  )
}

/** Alert mode Rencana / Riwayat: styling sama, tombol Kembali ke periode berjalan. */
export function ModeAlert({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 rounded-md bg-[#ECECF4] py-2 pr-2 pl-3.5 text-sm font-semibold text-[#4A4D7A]">
      <span className="flex-1">{children}</span>
      <Link to="/budget" className="flex h-9 shrink-0 items-center rounded-[10px] bg-primary px-3 text-sm font-extrabold text-on-brand">
        Kembali
      </Link>
    </div>
  )
}

export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-xs font-bold tracking-wide text-muted-foreground uppercase">{title}</h2>
      <div className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">{children}</div>
    </section>
  )
}

/** Pos pengeluaran merah mulai 75% terpakai; pos tabungan hijau (penuh = bagus). */
export function getRowTone(kind: CategoryKind, budget: number, spent: number) {
  const percent = budget > 0 ? Math.round((spent / budget) * 100) : spent > 0 ? 100 : 0
  if (kind === 'saving') return { percent, bar: 'bg-success', text: 'text-success' }
  const danger = percent >= 75
  return { percent, bar: danger ? 'bg-danger' : 'bg-primary', text: danger ? 'text-danger' : 'text-muted-foreground' }
}
