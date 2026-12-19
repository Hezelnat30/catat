import { queryOptions } from '@tanstack/react-query'
import { queryKeys } from '@/constants/query-keys'
import { getTransaction } from './server/get-transaction'
import { getTransactions } from './server/get-transactions'

export function transactionsQueryOptions(walletId: string | null) {
  return queryOptions({
    queryKey: queryKeys.transactions(walletId),
    queryFn: () => getTransactions({ data: walletId }),
  })
}

export function transactionQueryOptions(id: string) {
  return queryOptions({
    queryKey: queryKeys.transaction(id),
    queryFn: () => getTransaction({ data: id }),
  })
}
