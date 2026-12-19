import { queryOptions } from '@tanstack/react-query'
import { queryKeys } from '@/constants/query-keys'
import { getBudgetData } from './server/get-budget-data'

export function budgetQueryOptions(cycleId: string, currentCycleId: string) {
  return queryOptions({
    queryKey: queryKeys.budget(cycleId),
    queryFn: () => getBudgetData({ data: { cycleId, currentCycleId } }),
  })
}
