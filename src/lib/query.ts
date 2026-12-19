import type { QueryClient } from '@tanstack/react-query'
import { MONEY_QUERY_ROOTS } from '@/constants/query-keys'

/** Setelah simpan/urungkan/hapus: semua angka uang (Beranda, daftar, detail) diambil ulang. */
export function invalidateMoneyQueries(queryClient: QueryClient) {
  return queryClient.invalidateQueries({
    predicate: (query) => (MONEY_QUERY_ROOTS as readonly unknown[]).includes(query.queryKey[0]),
  })
}
