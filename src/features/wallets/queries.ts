import { queryOptions } from '@tanstack/react-query'
import { queryKeys } from '@/constants/query-keys'
import { getAccounts } from './server/accounts'
import { getReconciliations } from './server/get-reconciliations'
import { getWalletDetail } from './server/get-wallet-detail'

export function walletDetailQueryOptions(walletId: string, cycleId: string) {
  return queryOptions({
    queryKey: queryKeys.wallet(walletId, cycleId),
    queryFn: () => getWalletDetail({ data: { walletId, cycleId } }),
  })
}

export function reconciliationsQueryOptions(walletId: string) {
  return queryOptions({
    queryKey: queryKeys.reconciliations(walletId),
    queryFn: () => getReconciliations({ data: walletId }),
  })
}

export function accountsQueryOptions() {
  return queryOptions({ queryKey: queryKeys.accounts, queryFn: () => getAccounts() })
}
