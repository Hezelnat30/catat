import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { showToast } from '@/components/ui/toast'
import { invalidateMoneyQueries } from '@/lib/query'
import { archiveCategory } from '../server/mutations'

/** Hapus pos dari anggaran, lalu balik ke halaman Anggaran. */
export function useArchiveCategory({ categoryId, name }: { categoryId: string; name: string }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const { mutate, isPending, error } = useMutation({
    mutationFn: () => archiveCategory({ data: categoryId }),
    onSuccess: async () => {
      await invalidateMoneyQueries(queryClient)
      showToast({ title: `Pos ${name} dihapus`, description: 'Transaksinya tetap ada.' })
      navigate({ to: '/budget' })
    },
  })

  return { archive: mutate, isArchiving: isPending, archiveError: error }
}
