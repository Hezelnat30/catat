import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { PageHeader } from '@/components/common'
import { Button } from '@/components/ui/button'
import { showToast } from '@/components/ui/toast'
import { PaydayFields, type PaydayValue } from '@/features/setup'
import { addDays, formatWeekdayDayMonth } from '@/lib/date'
import { paydaySettingsQueryOptions } from '../queries'
import { updatePaydaySettings } from '../server/payday-settings'

/**
 * Pengaturan → Gajian. Awal siklus berjalan nggak berubah; akhirnya ikut gajian berikutnya
 * menurut aturan baru, jadi anggaran yang udah jalan tetap utuh.
 */
export function PaydaySettingsScreen({ cycleId }: { cycleId: string }) {
  const { data } = useSuspenseQuery(paydaySettingsQueryOptions(cycleId))
  const queryClient = useQueryClient()
  const router = useRouter()
  const navigate = useNavigate()
  const initial: PaydayValue = { day: data.day, rule: data.rule, salaryWalletId: data.salaryWalletId }
  const [value, setValue] = useState(initial)
  const changed = value.day !== initial.day || value.rule !== initial.rule || value.salaryWalletId !== initial.salaryWalletId

  const save = useMutation({
    mutationFn: () => updatePaydaySettings({ data: value }),
    onSuccess: async (endsOn) => {
      // Akhir siklus bisa bergeser: buang cache siklus harian, lalu muat ulang semua.
      queryClient.removeQueries({ queryKey: ['cycle'] })
      await queryClient.invalidateQueries()
      await router.invalidate()
      showToast({
        title: 'Gajian disimpan',
        description: endsOn ? `Siklus ini selesai ${formatWeekdayDayMonth(addDays(endsOn, -1))}.` : undefined,
      })
      navigate({ to: '/settings' })
    },
  })

  return (
    <div className="flex flex-col gap-4 py-6">
      <PageHeader title="Gajian" subtitle="Tanggal gajian & rekening gaji" back={{ to: '/settings', label: 'Pengaturan' }} />
      <PaydayFields
        value={value}
        onChange={setValue}
        wallets={data.wallets}
        today={data.today}
        footnote="Siklus yang lagi jalan tetap mulai dari tanggalnya; akhirnya ikut gajian berikutnya di atas."
      />
      {data.overrideDate && (
        <p className="rounded-md bg-muted px-4 py-3 text-sm">
          Gajian <strong>{formatWeekdayDayMonth(data.overrideDate)}</strong> udah kamu geser manual di Anggaran, jadi
          tanggal itu tetap dipakai.
        </p>
      )}
      {save.error && (
        <p role="alert" className="text-sm font-bold text-danger">
          {save.error.message}
        </p>
      )}
      <Button
        size="lg"
        disabled={!changed || !value.salaryWalletId || save.isPending}
        onClick={() => save.mutate()}
        className="h-12 text-base font-bold"
      >
        {save.isPending ? 'Menyimpan…' : 'Simpan'}
      </Button>
    </div>
  )
}
