import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { sessionQueryOptions } from '@/features/auth'

/**
 * Setelah `complete_setup`: ambil sesi baru dulu, baru ke Beranda. invalidate saja nggak cukup:
 * query sesi lagi nggak dipakai komponen, jadi nggak di-refetch, dan guard `/_app` membaca
 * `setupCompletedAt` lama → balik ke /setup.
 */
export function useEnterApp() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  return async () => {
    await queryClient.fetchQuery({ ...sessionQueryOptions(), staleTime: 0 })
    await navigate({ to: '/' })
  }
}
