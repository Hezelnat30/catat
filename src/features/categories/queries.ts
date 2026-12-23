import { queryOptions } from '@tanstack/react-query'
import { queryKeys } from '@/constants/query-keys'
import { getCategorySettings } from './server/category-settings'

export function categorySettingsQueryOptions() {
  return queryOptions({ queryKey: queryKeys.categorySettings, queryFn: () => getCategorySettings() })
}
