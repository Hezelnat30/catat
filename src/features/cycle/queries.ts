import { queryOptions } from '@tanstack/react-query'
import { queryKeys } from '@/constants/query-keys'
import { ensureCurrentCycle } from './server/ensure-current-cycle'
import { getMoneySummary } from './server/get-money-summary'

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

/** Data Beranda + pilihan pos/rekening. Di-invalidate setelah tiap mutasi uang. */
export function moneySummaryQueryOptions(cycleId: string) {
  return queryOptions({
    queryKey: queryKeys.home(cycleId),
    queryFn: () => getMoneySummary({ data: cycleId }),
  })
}
