import { queryOptions } from '@tanstack/react-query'
import { queryKeys } from '@/constants/query-keys'
import { getConnection } from './server/get-connection'

export function shortcutConnectionQueryOptions() {
  return queryOptions({
    queryKey: queryKeys.shortcutConnection,
    queryFn: () => getConnection(),
  })
}
