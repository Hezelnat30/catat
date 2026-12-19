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

/** Rekening awal di setup (PRD bagian 3.1). Nama dipakai buat mencocokkan baris yang sudah ada. */
export const DEFAULT_WALLET_NAMES = ['BCA', 'BLU']

/** Pilihan rekening di setup. Sengaja tanpa "lainnya" dan tanpa e-money (top up = pengeluaran). */
export const BANK_OPTIONS = [
  { group: 'Bank', names: ['BCA', 'Mandiri', 'BRI', 'BNI', 'BSI', 'CIMB Niaga', 'Permata', 'Danamon', 'BTN'] },
  { group: 'Bank digital', names: ['BLU', 'Jago', 'SeaBank', 'Jenius', 'Bank Neo', 'Allo Bank', 'Superbank', 'Krom'] },
]

/** Bank yang struknya sudah dibaca parser (PRD bagian 8). */
export const PARSED_BANKS = 'BCA dan blu'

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
}

/**
 * Template pos awal (PRD bagian 3.3). Nominal kosong, user yang isi. Nggak ada pos yang dikunci:
 * biaya admin dicatat user sendiri ke pos yang dia mau.
 */
export const BUDGET_TEMPLATE: BudgetTemplateItem[] = [
  { name: 'Tempat tinggal', kind: 'fixed', amount: 0, wallet: 'BCA' },
  { name: 'Makan', kind: 'flexible', amount: 0, wallet: 'BLU' },
  { name: 'Transportasi', kind: 'flexible', amount: 0, wallet: 'BCA' },
  { name: 'Kuota & internet', kind: 'flexible', amount: 0, wallet: 'BCA' },
  { name: 'Listrik', kind: 'flexible', amount: 0, wallet: 'BCA' },
]
