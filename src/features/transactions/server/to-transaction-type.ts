import type { AdjustmentDirection, TransactionType } from '../types'

/** Kolom `type`/`direction` dari DB (text) → union TS. Nilai asing dianggap pengeluaran. */
export function toTransactionType(type: string, direction: string | null): { type: TransactionType; direction: AdjustmentDirection } {
  if (type === 'adjustment') return { type, direction: direction === 'in' ? 'in' : 'out' }
  if (type === 'income' || type === 'transfer') return { type, direction: null }
  return { type: 'expense', direction: null }
}
