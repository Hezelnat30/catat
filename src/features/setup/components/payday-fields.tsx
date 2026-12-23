import { Select } from '@/components/ui/select'
import { cn } from '@/lib/cn'
import { getUpcomingPaydays, type PaydaySettings, type WeekendRule } from '@/lib/cycle'
import { formatDayMonth, formatWeekdayDate } from '@/lib/date'
import { WEEKEND_RULES } from '../constants'

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1)

export type PaydayValue = PaydaySettings & { salaryWalletId: string }

type PaydayFieldsProps = {
  value: PaydayValue
  onChange: (value: PaydayValue) => void
  wallets: { id: string; name: string }[]
  today: string
  /** Keterangan di bawah preview gajian. */
  footnote: string
}

/**
 * Isian gajian (tanggal, aturan weekend, rekening gaji) + preview 2 gajian berikutnya.
 * Dipakai setup langkah 2 dan Pengaturan → Gajian.
 */
export function PaydayFields({ value, onChange, wallets, today, footnote }: PaydayFieldsProps) {
  const upcoming = getUpcomingPaydays(value, today, 2)

  return (
    <>
      <div role="group" aria-label="Tanggal gajian" className="grid grid-cols-7 gap-1.5">
        {DAYS.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={n === value.day}
            onClick={() => onChange({ ...value, day: n })}
            className={cn(
              'h-11 cursor-pointer rounded-md text-base tabular-nums',
              n === value.day ? 'bg-primary font-extrabold text-primary-foreground' : 'border border-border bg-surface font-medium',
            )}
          >
            {n}
          </button>
        ))}
      </div>

      <fieldset className="m-0 flex flex-col gap-1 border-0 p-0">
        <legend className="mb-1.5 p-0 text-sm text-muted-foreground">Kalau jatuh di weekend</legend>
        {WEEKEND_RULES.map((option) => (
          <label key={option.value} className={cn('flex min-h-11 items-center gap-2.5 text-sm', option.value === value.rule && 'font-semibold')}>
            <input
              type="radio"
              name="rule"
              value={option.value}
              checked={option.value === value.rule}
              onChange={() => onChange({ ...value, rule: option.value as WeekendRule })}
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
          value={value.salaryWalletId}
          onChange={(event) => onChange({ ...value, salaryWalletId: event.currentTarget.value })}
          className="h-11 min-w-36 text-sm"
        >
          {wallets.map((wallet) => (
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
        <p className="text-xs text-muted-foreground">{footnote}</p>
      </section>
    </>
  )
}
