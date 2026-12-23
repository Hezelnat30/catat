import { queryOptions } from '@tanstack/react-query'
import { queryKeys } from '@/constants/query-keys'
import { getNotificationPrefs } from './server/notification-settings'

export function notificationPrefsQueryOptions() {
  return queryOptions({ queryKey: queryKeys.notificationPrefs, queryFn: () => getNotificationPrefs() })
}
