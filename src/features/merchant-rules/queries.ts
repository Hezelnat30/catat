import { queryOptions } from '@tanstack/react-query'
import { queryKeys } from '@/constants/query-keys'
import { getMerchantRules } from './server/get-merchant-rules'

export function merchantRulesQueryOptions() {
  return queryOptions({ queryKey: queryKeys.merchantRules, queryFn: () => getMerchantRules() })
}
