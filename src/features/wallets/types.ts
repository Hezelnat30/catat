import type { WalletKind } from '@/features/transactions/types'

export type WalletDetail = {
  id: string
  name: string
  kind: WalletKind
  balance: number
  moneyIn: number
  moneyOut: number
  cycle: { startsOn: string; endsOn: string }
}
