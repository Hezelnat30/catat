import { queryOptions } from '@tanstack/react-query'
import { queryKeys } from '@/constants/query-keys'
import { getExportCycles } from './server/get-export-cycles'

export function exportCyclesQueryOptions() {
  return queryOptions({ queryKey: queryKeys.exportCycles, queryFn: () => getExportCycles() })
}
