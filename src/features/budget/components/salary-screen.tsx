import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import type { FormEvent } from 'react'
import { RupiahInput } from '@/components/common/forms'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { showToast } from '@/components/ui/toast'
import { formatDayMonth } from '@/lib/date'
import { formatRupiah, parseRupiahInput } from '@/lib/money'
import { invalidateMoneyQueries } from '@/lib/query'
import { budgetQueryOptions } from '../queries'
import { confirmSalary } from '../server/mutations'
import { BudgetHeader } from './budget-header'

/** Hari gajian: konfirmasi nominal gaji → transaksi income + gaji siklus (`confirm_salary`). */
export function SalaryScreen({ cycleId }: { cycleId: string }) {
  const { data } = useSuspenseQuery(budgetQueryOptions(cycleId, cycleId))
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { cycle } = data
  const defaultWallet = data.wallets.find((w) => w.id === data.salaryWalletId)?.id ?? data.wallets[0]?.id ?? ''

  const confirm = useMutation({
    mutationFn: (input: { amount: number; walletId: string }) => confirmSalary({ data: { cycleId, ...input } }),
    onSuccess: async (_, input) => {
      await invalidateMoneyQueries(queryClient)
      const wallet = data.wallets.find((w) => w.id === input.walletId)
      showToast({
        title: `Gaji tercatat · +${formatRupiah(input.amount)}`,
        description: `Masuk ke ${wallet?.name}. Mau split? Tambah → Pindah.`,
        action: { label: 'Pindah', onClick: () => navigate({ to: '/add' }) },
      })
      navigate({ to: '/budget' })
    },
  })

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    confirm.mutate({ amount: parseRupiahInput(String(form.get('amount') ?? '')), walletId: String(form.get('wallet') ?? '') })
  }

  const subtitle = `Siklus ${formatDayMonth(cycle.startsOn)} – ${formatDayMonth(cycle.endsOn)}`

  if (cycle.salaryConfirmedAt && cycle.salaryAmount) {
    return (
      <div className="flex flex-col gap-3.5 py-6">
        <BudgetHeader title="Gaji siklus ini" subtitle={subtitle} />
        <p className="rounded-lg border border-border bg-surface p-4 text-sm">
          Gaji <strong className="tabular-nums">{formatRupiah(cycle.salaryAmount)}</strong> udah dikonfirmasi.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3.5 py-6">
      <BudgetHeader title="Gaji udah masuk?" subtitle={subtitle} />
      <p className="text-sm text-muted-foreground">
        Siklus baru udah jalan otomatis. Konfirmasi nominalnya biar saldo rekening ikut nambah.
      </p>

      <div className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
        <label className="flex min-h-16 items-center justify-between gap-3 px-4">
          <span className="text-sm text-muted-foreground">Nominal</span>
          <span className="flex items-center gap-1.5">
            <span className="text-sm text-muted-foreground">Rp</span>
            <RupiahInput name="amount" required defaultValue={data.lastSalary ?? 0} placeholder="0" className="w-40" />
          </span>
        </label>
        <label className="flex min-h-14 items-center justify-between gap-3 px-4">
          <span className="text-sm text-muted-foreground">Masuk ke</span>
          <Select name="wallet" defaultValue={defaultWallet} className="h-10 min-w-28 text-sm">
            {data.wallets.map((wallet) => (
              <option key={wallet.id} value={wallet.id}>
                {wallet.name}
              </option>
            ))}
          </Select>
        </label>
      </div>
      {data.lastSalary !== null && (
        <p className="px-1 text-sm text-muted-foreground">Diisi dari gaji terakhir. Ubah kalau beda.</p>
      )}

      {confirm.error && (
        <p role="alert" className="text-sm font-bold text-danger">
          {confirm.error.message}
        </p>
      )}
      <Button type="submit" size="lg" disabled={confirm.isPending} className="h-12 text-base font-bold">
        {confirm.isPending ? 'Menyimpan…' : 'Konfirmasi gaji'}
      </Button>
    </form>
  )
}
