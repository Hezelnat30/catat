import { queryOptions, useSuspenseQuery } from '@tanstack/react-query'
import { queryKeys } from '@/constants/query-keys'
import { getMasterData } from './server/get-master-data'
import type { MasterType } from './types'

/** Master data jarang berubah: diambil sekali per sesi tab. */
export function masterDataQueryOptions(type: MasterType) {
  return queryOptions({
    queryKey: queryKeys.masterData(type),
    queryFn: () => getMasterData({ data: type }),
    staleTime: Number.POSITIVE_INFINITY,
  })
}

/** Pakai di komponen; route-nya wajib `ensureQueryData(masterDataQueryOptions(type))` di loader. */
export function useMasterData(type: MasterType) {
  return useSuspenseQuery(masterDataQueryOptions(type)).data
}
