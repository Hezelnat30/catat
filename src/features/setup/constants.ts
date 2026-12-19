import type { WeekendRule } from '@/lib/cycle'

/**
 * Urutan langkah setup = segmen URL `/setup/<step>`. `pasang` cuma panduan (nggak disimpan),
 * jadi `profiles.setup_step` kosong = mulai dari `pasang`.
 */
export const SETUP_STEPS = ['pasang', 'rekening', 'gajian', 'anggaran', 'shortcut', 'back-tap', 'tes'] as const

/** Path route tiap langkah (literal, biar `<Link to>` tetap type-safe). */
export const SETUP_PATHS = {
  pasang: '/setup/pasang',
  rekening: '/setup/rekening',
  gajian: '/setup/gajian',
  anggaran: '/setup/anggaran',
  shortcut: '/setup/shortcut',
  'back-tap': '/setup/back-tap',
  tes: '/setup/tes',
} as const

/** Rekening MVP (PRD bagian 3.1). Nama dipakai buat mencocokkan baris yang sudah ada. */
export const DEFAULT_WALLETS = [{ name: 'BCA' }, { name: 'BLU' }] as const

export const WEEKEND_RULES: { value: WeekendRule; label: string }[] = [
  { value: 'maju', label: 'Maju ke hari kerja sebelumnya' },
  { value: 'mundur', label: 'Mundur ke hari kerja berikutnya' },
  { value: 'tetap', label: 'Tetap tanggal itu' },
]

export type BudgetTemplateItem = {
  name: string
  kind: 'fixed' | 'flexible'
  amount: number
  wallet: 'BCA' | 'BLU'
  isSystem?: boolean
}

/**
 * Template pos awal (PRD bagian 3.3). Nominal kosong, user yang isi. "Lainnya" = pos sistem:
 * fee transfer otomatis masuk ke sini, jadi nggak bisa dihapus (nominalnya tetap bebas).
 */
export const BUDGET_TEMPLATE: BudgetTemplateItem[] = [
  { name: 'Tempat tinggal', kind: 'fixed', amount: 0, wallet: 'BCA' },
  { name: 'Makan', kind: 'flexible', amount: 0, wallet: 'BLU' },
  { name: 'Transportasi', kind: 'flexible', amount: 0, wallet: 'BCA' },
  { name: 'Kuota & internet', kind: 'flexible', amount: 0, wallet: 'BCA' },
  { name: 'Listrik', kind: 'flexible', amount: 0, wallet: 'BCA' },
  { name: 'Lainnya', kind: 'flexible', amount: 0, wallet: 'BCA', isSystem: true },
]
