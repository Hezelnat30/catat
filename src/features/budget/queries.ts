import { queryOptions } from '@tanstack/react-query'
import { queryKeys } from '@/constants/query-keys'
import { getBudgetData } from './server/get-budget-data'
import { getCategoryDetail } from './server/get-category-detail'
import { getPaydaySettings } from './server/payday-settings'

export function budgetQueryOptions(cycleId: string, currentCycleId: string) {
  return queryOptions({
    queryKey: queryKeys.budget(cycleId),
    queryFn: () => getBudgetData({ data: { cycleId, currentCycleId } }),
  })
}

export function categoryDetailQueryOptions(cycleId: string, categoryId: string) {
  return queryOptions({
    queryKey: queryKeys.budgetCategory(cycleId, categoryId),
    queryFn: () => getCategoryDetail({ data: { cycleId, categoryId } }),
  })
}

export function paydaySettingsQueryOptions(cycleId: string) {
  return queryOptions({
    queryKey: [...queryKeys.paydaySettings, cycleId],
    queryFn: () => getPaydaySettings({ data: cycleId }),
  })
}
