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
