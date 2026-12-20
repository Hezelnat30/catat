const jakartaDateTime = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

/** "18 Des 2026, 09.41": tampilan waktu dalam zona Jakarta. */
export function formatJakartaDateTime(iso: string): string {
  return jakartaDateTime.format(new Date(iso))
}

const jakartaIsoDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** Tanggal Jakarta `YYYY-MM-DD` (cermin `jkt_date()` di SQL). */
export function toJakartaDate(date: Date = new Date()): string {
  return jakartaIsoDate.format(date)
}

const dayMonth = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const weekdayDate = new Intl.DateTimeFormat('id-ID', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

/** `2026-12-25` → "25 Des". Input tanggal tanpa jam, jadi diformat di UTC biar nggak geser. */
export function formatDayMonth(isoDate: string): string {
  return dayMonth.format(new Date(`${isoDate}T00:00:00Z`))
}

/** `2026-12-23` → "Rab, 23 Des 2026". */
export function formatWeekdayDate(isoDate: string): string {
  return weekdayDate.format(new Date(`${isoDate}T00:00:00Z`))
}

const jakartaParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** ISO → nilai `<input type="datetime-local">` dalam jam Jakarta: "2026-12-15T09:03". */
export function toJakartaInputValue(iso: string): string {
  const part = (type: string) => jakartaParts.formatToParts(new Date(iso)).find((p) => p.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`
}

/** Nilai `datetime-local` (jam Jakarta) → ISO dengan offset +07:00. */
export function fromJakartaInputValue(value: string): string {
  return `${value}:00+07:00`
}

const jakartaTime = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** "09.03" (jam Jakarta). */
export function formatJakartaTime(iso: string): string {
  return jakartaTime.format(new Date(iso))
}

/** ISO → "20 Des" (tanggal Jakarta). */
export function formatJakartaDayMonth(iso: string): string {
  return formatDayMonth(toJakartaDate(new Date(iso)))
}

/** "15 Des · 09.03" (jam Jakarta). */
export function formatJakartaShort(iso: string): string {
  return `${formatDayMonth(toJakartaDate(new Date(iso)))} · ${formatJakartaTime(iso)}`
}

const weekdayDayMonth = new Intl.DateTimeFormat('id-ID', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})

/** `2026-12-15` → "Sel, 15 Des". */
export function formatWeekdayDayMonth(isoDate: string): string {
  return weekdayDayMonth.format(new Date(`${isoDate}T00:00:00Z`))
}

/** Selisih hari kalender antara dua tanggal `YYYY-MM-DD` (b − a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)
}

/** `2026-12-15` + 3 → `2026-12-18` (kalender murni, tanpa zona waktu). */
export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/**
 * Periode siklus buat label: "25 Nov – 24 Des 2026", beda tahun "25 Des 2026 – 24 Jan 2027".
 * `endsOn` = hari gajian berikutnya (eksklusif), jadi hari terakhir = sehari sebelumnya.
 */
export function formatPeriod(startsOn: string, endsOn: string): string {
  const last = addDays(endsOn, -1)
  const startYear = startsOn.slice(0, 4)
  const lastYear = last.slice(0, 4)
  return startYear === lastYear
    ? `${formatDayMonth(startsOn)} – ${formatDayMonth(last)} ${lastYear}`
    : `${formatDayMonth(startsOn)} ${startYear} – ${formatDayMonth(last)} ${lastYear}`
}

/**
 * Ganti tanggal (Jakarta) sebuah waktu, jam-menitnya dipertahankan. Dipakai input tanggal
 * tanpa jam: transaksi baru tetap pakai jam sekarang, transaksi lama tetap jam aslinya,
 * jadi urutan dalam sehari nggak rusak.
 */
export function withJakartaDate(iso: string, isoDate: string): string {
  const time = toJakartaInputValue(iso).slice(11)
  return fromJakartaInputValue(`${isoDate}T${time}`)
}

/** `YYYY-MM-DD` ↔ `Date` lokal tengah malam (buat kalender). Komponen tanggal dibaca apa adanya, tanpa geser zona. */
export function isoDateToLocalDate(isoDate: string): Date {
  return new Date(Number(isoDate.slice(0, 4)), Number(isoDate.slice(5, 7)) - 1, Number(isoDate.slice(8, 10)))
}

export function localDateToIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** "Hari ini" / "Kemarin" / "Sel, 15 Des" / "Sel, 15 Des 2025" (beda tahun). */
export function formatRelativeDate(isoDate: string, today: string = toJakartaDate()): string {
  if (isoDate === today) return 'Hari ini'
  if (isoDate === addDays(today, -1)) return 'Kemarin'
  return isoDate.slice(0, 4) === today.slice(0, 4) ? formatWeekdayDayMonth(isoDate) : formatWeekdayDate(isoDate)
}
