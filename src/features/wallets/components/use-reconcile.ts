import { useMutation, useQueryClient } from '@tanstack/react-query'
import { showToast } from '@/components/ui/toast'
import { formatRupiahDiff } from '@/lib/money'
import { invalidateMoneyQueries } from '@/lib/query'
import { BALANCE_CHANGED, reconcileWallet, type ReconcileInput, undoReconciliation } from '../server/reconcile'
import type { ReconcileResult } from '../types'

export function isBalanceChanged(error: Error | null): boolean {
  return error?.message === BALANCE_CHANGED
}

/**
 * Simpan cocokkan + toast hasil (Urungkan 5 detik kalau ada transaksi selisih).
 * `balance_changed` → semua angka uang di-refetch; sheet/form menampilkan saldo baru dari query.
 */
export function useReconcile(wallet: { id: string; name: string }, onSaved?: (result: ReconcileResult) => void) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: Omit<ReconcileInput, 'walletId'>) => reconcileWallet({ data: { ...input, walletId: wallet.id } }),
    onSuccess: async (result) => {
      await invalidateMoneyQueries(queryClient)
      onSaved?.(result)
      if (result.diff === 0) {
        showToast({ title: `Saldo ${wallet.name} udah cocok` })
        return
      }
      showToast({
        title: `Saldo ${wallet.name} disesuaikan · ${formatRupiahDiff(result.diff)}`,
        description: 'Sekarang sama dengan saldo di app bank',
        action: {
          label: 'Urungkan',
          onClick: async () => {
            try {
              await undoReconciliation({ data: result.reconciliationId })
              await invalidateMoneyQueries(queryClient)
              showToast({ title: 'Cocokkan diurungkan', description: `Saldo ${wallet.name} balik seperti sebelumnya` })
            } catch (error) {
              showToast({ title: 'Gagal diurungkan', description: error instanceof Error ? error.message : undefined })
            }
          },
        },
      })
    },
    onError: async (error) => {
      if (isBalanceChanged(error)) await invalidateMoneyQueries(queryClient)
    },
  })
}
