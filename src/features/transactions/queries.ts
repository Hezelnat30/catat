import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query'
import { queryKeys } from '@/constants/query-keys'
import { getTransaction } from './server/get-transaction'
import { getTransactions, type TransactionCursor, type TransactionFilter } from './server/get-transactions'

/** Infinite query: halaman pertama dimuat di loader, sisanya saat scroll mendekati bawah. */
export function transactionsQueryOptions(filter: TransactionFilter) {
  return infiniteQueryOptions({
    queryKey: queryKeys.transactions(filter.walletId, filter.type, filter.since ?? null),
    queryFn: ({ pageParam }) => getTransactions({ data: { ...filter, cursor: pageParam } }),
    initialPageParam: null as TransactionCursor | null,
    getNextPageParam: (page) => page.nextCursor,
  })
}

export function transactionQueryOptions(id: string) {
  return queryOptions({
    queryKey: queryKeys.transaction(id),
    queryFn: () => getTransaction({ data: id }),
  })
}
