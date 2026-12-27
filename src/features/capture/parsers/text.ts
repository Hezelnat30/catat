// Helper murni untuk parser struk. Semua menerima baris OCR yang sudah di-trim.

export function toLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}

/**
 * Nilai sebuah label. OCR iPhone kadang menaruh nilai di baris yang sama
 * ("Payment to HAPPYNEST LAUNDRY"), kadang di baris berikutnya.
 */
export function valueAfter(lines: string[], label: RegExp): string | null {
  const index = lines.findIndex((line) => label.test(line))
  if (index === -1) return null
  const sameLine = lines[index]!.replace(label, '').trim()
  return sameLine || (lines[index + 1] ?? null)
}

/** Seperti `valueAfter`, tapi nilainya bisa kepotong ke beberapa baris sampai ketemu `stop`. */
export function multilineValueAfter(lines: string[], label: RegExp, stop: RegExp): string | null {
  const index = lines.findIndex((line) => label.test(line))
  if (index === -1) return null
  const parts = [lines[index]!.replace(label, '').trim()].filter(Boolean)
  for (const line of lines.slice(index + 1)) {
    if (stop.test(line)) break
    parts.push(line)
  }
  return parts.join(' ') || null
}

/**
 * Format angka ditentukan dari prefix mata uang, bukan ditebak dari tanda baca:
 * `IDR 4,300,000.00` → koma ribuan. `Rp 65.000,00` / `RP 103.000` → titik ribuan.
 * OCR blu sering membaca "Rp" jadi "RD", jadi R[pPD] diterima.
 */
const AMOUNT_PATTERN = /\b(IDR|R[pPD])\s*([\d.,]+)/

export function findAmount(lines: string[]): { amount: number; lineIndex: number } | null {
  for (const [lineIndex, line] of lines.entries()) {
    const match = AMOUNT_PATTERN.exec(line)
    if (!match) continue
    const [, prefix, raw] = match
    const [thousandSep, decimalSep] = prefix === 'IDR' ? [',', '.'] : ['.', ',']
    const integerPart = raw!.split(decimalSep)[0]!.split(thousandSep).join('')
    if (!/^\d+$/.test(integerPart)) continue
    const amount = Number(integerPart)
    if (amount > 0) return { amount, lineIndex }
  }
  return null
}

const EN_MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const ID_MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, jun: 6, jul: 7, agu: 8, agt: 8, agus: 8, sep: 9, okt: 10, nov: 11, des: 12,
}

function pad(value: number | string): string {
  return String(value).padStart(2, '0')
}

function toJakartaIso(year: string, month: number, day: string, time: string): string {
  return `${year}-${pad(month)}-${pad(day)}T${time}+07:00`
}

/** myBCA: `15 Dec 2026 09:03:05`. */
export function findEnglishDateTime(text: string): string | null {
  const match = /(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})\s+(\d{2}:\d{2}:\d{2})/.exec(text)
  if (!match) return null
  const [, day, monthName, year, time] = match
  const month = EN_MONTHS.indexOf(monthName!.toLowerCase()) + 1
  return month ? toJakartaIso(year!, month, day!, time!) : null
}

/** blu: `16 Des 2026 | 09:11:15 WIB`. */
export function findIndonesianDateTime(text: string): string | null {
  const match = /(\d{1,2})\s+([A-Za-z]{3,4})[a-z]*\s+(\d{4})\s*\|?\s*(\d{2}:\d{2}:\d{2})/.exec(text)
  if (!match) return null
  const [, day, monthName, year, time] = match
  const month = ID_MONTHS[monthName!.toLowerCase()] ?? ID_MONTHS[monthName!.slice(0, 3).toLowerCase()]
  return month ? toJakartaIso(year!, month, day!, time!) : null
}

/** Ref tanpa spasi: `AAAA AAJM AZEG` → `AAAAAAJMAZEG`. */
export function normalizeRef(value: string | null): string | null {
  const ref = value?.replace(/\s+/g, '').toUpperCase() ?? ''
  return /^[A-Z0-9]{6,}$/.test(ref) ? ref : null
}
