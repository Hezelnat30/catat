/** Validasi input server function (dipanggil di `.validator`). Error-nya tampil ke user. */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function assertId(value: unknown, label: string): string {
  if (typeof value !== 'string' || !UUID.test(value)) throw new Error(`${label} nggak valid`)
  return value
}

export function assertAmount(value: unknown, label = 'Nominal'): number {
  if (!Number.isSafeInteger(value) || (value as number) <= 0) throw new Error(`${label} harus lebih dari 0`)
  return value as number
}

export function assertIso(value: unknown): string {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) throw new Error('Waktu nggak valid')
  return value
}

export function cleanText(value: unknown, max = 120): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}
