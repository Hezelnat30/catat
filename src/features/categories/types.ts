import type { CategoryKind } from '@/lib/budget'

export type CategorySettingsItem = {
  id: string
  name: string
  kind: CategoryKind
  defaultWalletId: string | null
  /** Tanggal jatuh tempo, cuma pos Utama. */
  dueDay: number | null
}

export type CategorySettingsData = {
  categories: CategorySettingsItem[]
  wallets: { id: string; name: string }[]
}
