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
