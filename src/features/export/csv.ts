/** Pembentuk CSV murni (tanpa I/O), dipakai server route /api/export. */

export const CSV_HEADER = ['Tanggal', 'Tipe', 'Nominal', 'Pos', 'Dari', 'Ke', 'Merchant', 'Catatan', 'Ref'] as const

export type CsvRow = Record<(typeof CSV_HEADER)[number], string | number>

/**
 * Satu sel CSV. Teks yang diawali = + - @ tab/CR diberi `'` supaya Excel/Sheets nggak
 * menjalankannya sebagai rumus (CSV injection dari nama merchant/catatan). Angka dibiarkan.
 */
function toCell(value: string | number): string {
  if (typeof value === 'number') return String(value)
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

/** CSV koma, baris pertama header, akhir baris CRLF (RFC 4180). BOM biar Excel baca UTF-8. */
export function toCsv(rows: CsvRow[]): string {
  const lines = [CSV_HEADER.join(','), ...rows.map((row) => CSV_HEADER.map((key) => toCell(row[key])).join(','))]
  return `\uFEFF${lines.join('\r\n')}\r\n`
}
