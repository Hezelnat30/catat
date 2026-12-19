// Cermin logika tanggal gajian & siklus di SQL (`compute_payday`, `ensure_cycle_for`,
// migration f4_setup_cycle) untuk preview di UI. Sumber kebenaran tetap di database.
// Semua tanggal berupa string `YYYY-MM-DD` dan dihitung di UTC supaya nggak kena zona waktu.

export type WeekendRule = 'maju' | 'mundur' | 'tetap'

export type PaydaySettings = { day: number; rule: WeekendRule }

function toIso(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function addMonths(year: number, monthIndex: number, delta: number): [number, number] {
  const date = new Date(Date.UTC(year, monthIndex + delta, 1))
  return [date.getUTCFullYear(), date.getUTCMonth()]
}

/** Gajian bulan itu: tanggal > jumlah hari → hari terakhir; Sabtu/Minggu sesuai aturan. */
export function computePayday({ day, rule }: PaydaySettings, year: number, monthIndex: number): string {
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
  const date = new Date(Date.UTC(year, monthIndex, Math.min(day, lastDay)))
  const weekday = date.getUTCDay() // 0 = Minggu, 6 = Sabtu
  if (weekday === 6 || weekday === 0) {
    if (rule === 'maju') date.setUTCDate(date.getUTCDate() - (weekday === 6 ? 1 : 2))
    if (rule === 'mundur') date.setUTCDate(date.getUTCDate() + (weekday === 6 ? 2 : 1))
  }
  return toIso(date)
}

export type CycleRange = {
  startsOn: string
  endsOn: string // eksklusif
  nominalPayday: string
  /** Tanggal nominal gajian berikutnya, buat label "25 Nov – 25 Des". */
  nextNominalPayday: string
  isEarly: boolean
}

/** Siklus yang memuat `today` (gajian efektif terakhir ≤ hari ini sampai gajian berikutnya). */
export function getCycleForDate(settings: PaydaySettings, today: string): CycleRange {
  const [year, monthIndex] = [Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1]
  const payday = (delta: number) => computePayday(settings, ...addMonths(year, monthIndex, delta))

  const delta = payday(1) <= today ? 1 : payday(0) <= today ? 0 : -1
  const startsOn = payday(delta)
  const nominal = (d: number) => computePayday({ ...settings, rule: 'tetap' }, ...addMonths(year, monthIndex, d))
  const nominalPayday = nominal(delta)
  return {
    startsOn,
    endsOn: payday(delta + 1),
    nominalPayday,
    nextNominalPayday: nominal(delta + 1),
    isEarly: startsOn < nominalPayday,
  }
}

/** `count` gajian berikutnya setelah hari ini, untuk preview di setup. */
export function getUpcomingPaydays(settings: PaydaySettings, today: string, count: number) {
  const [year, monthIndex] = [Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1]
  const result: { date: string; nominal: string }[] = []
  for (let delta = 0; result.length < count && delta < count + 2; delta++) {
    const date = computePayday(settings, ...addMonths(year, monthIndex, delta))
    if (date > today) {
      result.push({ date, nominal: computePayday({ ...settings, rule: 'tetap' }, ...addMonths(year, monthIndex, delta)) })
    }
  }
  return result
}
