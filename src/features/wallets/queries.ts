import { queryOptions } from '@tanstack/react-query'
import { queryKeys } from '@/constants/query-keys'
import { getWalletDetail } from './server/get-wallet-detail'

export function walletDetailQueryOptions(walletId: string, cycleId: string) {
  return queryOptions({
    queryKey: queryKeys.wallet(walletId, cycleId),
    queryFn: () => getWalletDetail({ data: { walletId, cycleId } }),
  })
}
