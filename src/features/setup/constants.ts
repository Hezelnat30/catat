import type { WeekendRule } from '@/lib/cycle'

/**
 * Urutan langkah setup = segmen URL `/setup/<step>`. `profiles.setup_step` kosong = mulai dari
 * `rekening`. Pasang ke Home Screen ada sebelum login (halaman Masuk), bukan di sini.
 */
export const SETUP_STEPS = ['rekening', 'gajian', 'anggaran', 'shortcut', 'back-tap', 'tes'] as const

/** HP selain iPhone nggak punya Shortcut/Back Tap: setup selesai di langkah anggaran, nyatet manual. */
export const MANUAL_SETUP_STEPS = ['rekening', 'gajian', 'anggaran'] as const

/** Path route tiap langkah (literal, biar `<Link to>` tetap type-safe). */
export const SETUP_PATHS = {
  rekening: '/setup/accounts',
  gajian: '/setup/payday',
  anggaran: '/setup/budget',
  shortcut: '/setup/shortcut',
  'back-tap': '/setup/back-tap',
  tes: '/setup/test',
} as const

/** Rekening awal di setup (PRD bagian 3.1): kode bank dari master data `banks`. */
export const DEFAULT_BANK_CODES = ['bca', 'blu']

export const WEEKEND_RULES: { value: WeekendRule; label: string }[] = [
  { value: 'maju', label: 'Maju ke hari kerja sebelumnya' },
  { value: 'mundur', label: 'Mundur ke hari kerja berikutnya' },
  { value: 'tetap', label: 'Tetap tanggal itu' },
]

export type BudgetTemplateItem = {
  name: string
  kind: 'fixed' | 'flexible' | 'saving'
  amount: number
  /** Kode bank rekening default; kalau user nggak punya, pakai rekening pertama. */
  bankCode: string
}

/**
 * Template pos awal (PRD bagian 3.3). Nominal kosong, user yang isi. Nggak ada pos yang dikunci:
 * biaya admin dicatat user sendiri ke pos yang dia mau.
 */
export const BUDGET_TEMPLATE: BudgetTemplateItem[] = [
  { name: 'Kost', kind: 'fixed', amount: 0, bankCode: 'bca' },
  { name: 'Makan', kind: 'flexible', amount: 0, bankCode: 'blu' },
  { name: 'Transportasi', kind: 'flexible', amount: 0, bankCode: 'bca' },
  { name: 'Kuota & internet', kind: 'flexible', amount: 0, bankCode: 'bca' },
  { name: 'Listrik', kind: 'flexible', amount: 0, bankCode: 'bca' },
  // Pos tabungan: terisi dari Pindah ke rekening tabungan, bukan pengeluaran.
  { name: 'Nabung', kind: 'saving', amount: 0, bankCode: 'bca' },
]

/** Rekening tabungan default di setup (bisa diganti nama atau dihapus). */
export const DEFAULT_SAVINGS_NAME = 'Tabungan'
