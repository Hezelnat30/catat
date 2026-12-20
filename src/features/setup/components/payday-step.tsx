import { useMutation } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Select } from '@/components/ui/select'
import { cn } from '@/lib/cn'
import { getUpcomingPaydays, type WeekendRule } from '@/lib/cycle'
import { formatDayMonth, formatWeekdayDate } from '@/lib/date'
import { SETUP_PATHS, WEEKEND_RULES } from '../constants'
import { saveSetupPayday } from '../server/save-setup'
import type { SetupState } from '../types'
import { FormError, SetupPrimaryButton, SetupShell } from './setup-shell'

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1)

/** Langkah 2: tanggal gajian, aturan weekend, rekening gaji, preview 2 gajian berikutnya. */
export function PaydayStep({ state }: { state: SetupState }) {
  const navigate = useNavigate()
  const [day, setDay] = useState(state.payday.day ?? 25)
  const [rule, setRule] = useState<WeekendRule>(state.payday.rule)
  const [walletId, setWalletId] = useState(state.payday.salaryWalletId ?? state.wallets.find((w) => w.kind === 'regular')?.id ?? '')

  const mutation = useMutation({
    mutationFn: () => saveSetupPayday({ data: { day, rule, salaryWalletId: walletId } }),
    onSuccess: () => navigate({ to: SETUP_PATHS.anggaran }),
  })
  const upcoming = getUpcomingPaydays({ day, rule }, state.today, 2)

  return (
    <SetupShell
      step="gajian"
      title="Gajian tiap tanggal berapa?"
      description="Bisa diubah nanti di Pengaturan → Gajian."
      footer={
        <>
          <FormError error={mutation.error} />
          <SetupPrimaryButton type="button" onClick={() => mutation.mutate()} pending={mutation.isPending}>
            Lanjut ke anggaran
          </SetupPrimaryButton>
        </>
      }
    >
      <div role="group" aria-label="Tanggal gajian" className="grid grid-cols-7 gap-1.5">
        {DAYS.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={n === day}
            onClick={() => setDay(n)}
            className={cn(
              'h-11 cursor-pointer rounded-md text-base tabular-nums',
              n === day ? 'bg-primary font-extrabold text-primary-foreground' : 'border border-border bg-surface font-medium',
            )}
          >
            {n}
          </button>
        ))}
      </div>

      <fieldset className="m-0 flex flex-col gap-1 border-0 p-0">
        <legend className="mb-1.5 p-0 text-sm text-muted-foreground">Kalau jatuh di weekend</legend>
        {WEEKEND_RULES.map((option) => (
          <label key={option.value} className={cn('flex min-h-11 items-center gap-2.5 text-sm', option.value === rule && 'font-semibold')}>
            <input
              type="radio"
              name="rule"
              value={option.value}
              checked={option.value === rule}
              onChange={() => setRule(option.value)}
              className="size-4.5 accent-foreground"
            />
            {option.label}
          </label>
        ))}
      </fieldset>

      <div className="flex items-center justify-between gap-3">
        <label htmlFor="salary-wallet" className="text-sm text-muted-foreground">
          Gaji masuk ke
        </label>
        <Select
          id="salary-wallet"
          value={walletId}
          onChange={(event) => setWalletId(event.currentTarget.value)}
          className="h-11 min-w-36 text-sm"
        >
          {state.wallets.filter((w) => w.kind === 'regular').map((wallet) => (
            <option key={wallet.id} value={wallet.id}>
              {wallet.name}
            </option>
          ))}
        </Select>
      </div>

      <section className="flex flex-col gap-1.5 rounded-lg bg-primary-subtle px-4 py-3.5 text-sm">
        <h2 className="text-sm font-bold">Gajian berikutnya</h2>
        {upcoming.map((payday) => (
          <div key={payday.date} className="flex justify-between gap-2">
            <span>{formatWeekdayDate(payday.date)}</span>
            {payday.date === payday.nominal ? (
              <span className="text-muted-foreground">normal</span>
            ) : (
              <span className="rounded-full bg-warning px-2 py-0.5 text-xs font-bold">
                {payday.date < payday.nominal ? 'maju' : 'mundur'} · {formatDayMonth(payday.nominal)} weekend
              </span>
            )}
          </div>
        ))}
        <p className="text-xs text-muted-foreground">Libur nasional diatur manual tiap bulan di Anggaran → Gajian bulan ini.</p>
      </section>
    </SetupShell>
  )
}
