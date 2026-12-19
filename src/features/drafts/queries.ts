import { queryOptions } from '@tanstack/react-query'
import { queryKeys } from '@/constants/query-keys'
import { getReviewData } from './server/get-review-data'

export function reviewQueryOptions(draftId: string) {
  return queryOptions({
    queryKey: queryKeys.review(draftId),
    queryFn: () => getReviewData({ data: draftId }),
  })
}
