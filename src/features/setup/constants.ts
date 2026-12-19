import type { WeekendRule } from '@/lib/cycle'

/** Urutan langkah setup = nilai `profiles.setup_step` = segmen URL `/setup/<step>`. */
export const SETUP_STEPS = ['rekening', 'gajian', 'anggaran', 'shortcut', 'back-tap', 'tes'] as const

/** Path route tiap langkah (literal, biar `<Link to>` tetap type-safe). */
export const SETUP_PATHS = {
  rekening: '/setup/rekening',
  gajian: '/setup/gajian',
  anggaran: '/setup/anggaran',
  shortcut: '/setup/shortcut',
  'back-tap': '/setup/back-tap',
  tes: '/setup/tes',
} as const

/** Rekening MVP (PRD bagian 3.1). Nama dipakai buat mencocokkan baris yang sudah ada. */
export const DEFAULT_WALLETS = [
  { name: 'BCA', role: 'Operasional', note: 'Gaji masuk di sini' },
  { name: 'BLU', role: 'Tabungan & makan', note: null },
] as const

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

/** Template pos awal (PRD bagian 3.3). Nominal 0 = diisi owner. */
export const BUDGET_TEMPLATE: BudgetTemplateItem[] = [
  { name: 'Kost', kind: 'fixed', amount: 2_000_000, wallet: 'BCA' },
  { name: 'Kirim ortu', kind: 'fixed', amount: 0, wallet: 'BCA' },
  { name: 'Catering weekday', kind: 'fixed', amount: 0, wallet: 'BLU' },
  { name: 'Makan', kind: 'flexible', amount: 900_000, wallet: 'BLU' },
  { name: 'Transport', kind: 'flexible', amount: 400_000, wallet: 'BCA' },
  { name: 'Kopi & snack', kind: 'flexible', amount: 300_000, wallet: 'BLU' },
  { name: 'Belanja', kind: 'flexible', amount: 500_000, wallet: 'BCA' },
  { name: 'Listrik (token)', kind: 'flexible', amount: 150_000, wallet: 'BCA' },
  { name: 'Laundry', kind: 'flexible', amount: 0, wallet: 'BCA' },
  { name: 'Biaya admin', kind: 'flexible', amount: 20_000, wallet: 'BCA', isSystem: true },
]
