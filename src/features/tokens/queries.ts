import { queryOptions } from '@tanstack/react-query'
import { queryKeys } from '@/constants/query-keys'
import { listTokens } from './server/list-tokens'

export function connectTokensQueryOptions() {
  return queryOptions({
    queryKey: queryKeys.connectTokens,
    queryFn: () => listTokens(),
  })
}
