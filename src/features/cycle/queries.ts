import { queryOptions } from '@tanstack/react-query'
import { queryKeys } from '@/constants/query-keys'
import { ensureCurrentCycle } from './server/ensure-current-cycle'

/**
 * Key memuat tanggal Jakarta hari ini + staleTime Infinity (PRD bagian 6.3): RPC cuma jalan
 * sekali per hari per tab, otomatis jalan lagi begitu tanggal berganti.
 */
export function currentCycleQueryOptions(jakartaToday: string) {
  return queryOptions({
    queryKey: queryKeys.cycle(jakartaToday),
    queryFn: () => ensureCurrentCycle(),
    staleTime: Number.POSITIVE_INFINITY,
  })
}
