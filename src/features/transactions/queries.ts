import { queryOptions } from '@tanstack/react-query'
import { queryKeys } from '@/constants/query-keys'
import { getTransaction } from './server/get-transaction'
import { getTransactions, type TransactionFilter } from './server/get-transactions'

export function transactionsQueryOptions(filter: TransactionFilter) {
  return queryOptions({
    queryKey: queryKeys.transactions(filter.walletId, filter.type),
    queryFn: () => getTransactions({ data: filter }),
  })
}

export function transactionQueryOptions(id: string) {
  return queryOptions({
    queryKey: queryKeys.transaction(id),
    queryFn: () => getTransaction({ data: id }),
  })
}
