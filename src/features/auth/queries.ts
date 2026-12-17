import { queryOptions } from '@tanstack/react-query'
import { queryKeys } from '@/constants/query-keys'
import { getSessionUser } from './server/get-session-user'

export function sessionQueryOptions() {
  return queryOptions({
    queryKey: queryKeys.session,
    queryFn: () => getSessionUser(),
    staleTime: 5 * 60_000,
  })
}
