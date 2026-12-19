import { useMutation } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import type { FormEvent } from 'react'
import { RupiahInput } from '@/components/forms'
import { parseRupiahInput } from '@/lib/money'
import { DEFAULT_WALLETS, SETUP_PATHS } from '../constants'
import { saveSetupWallets, type WalletInput } from '../server/save-setup'
import type { SetupWallet } from '../types'
import { FormError, SetupPrimaryButton, SetupShell } from './setup-shell'

const fieldClass =
  'h-11 w-40 rounded-md border border-input bg-surface px-3 text-right text-sm font-semibold outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/30'

/** Langkah 1 (PRD bagian 9.3 `/setup/rekening`): BCA & BLU, peran, 4 digit, saldo sekarang. */
export function WalletsStep({ wallets }: { wallets: SetupWallet[] }) {
  const navigate = useNavigate()
  const mutation = useMutation({
    mutationFn: (data: WalletInput[]) => saveSetupWallets({ data }),
    onSuccess: () => navigate({ to: SETUP_PATHS.gajian }),
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    mutation.mutate(
      DEFAULT_WALLETS.map(({ name }) => ({
        name,
        role: String(form.get(`${name}:role`) ?? ''),
        last4: String(form.get(`${name}:last4`) ?? ''),
        openingBalance: parseRupiahInput(String(form.get(`${name}:balance`) ?? '')),
      })),
    )
  }

  return (
    <form onSubmit={handleSubmit} className="contents">
      <SetupShell
        step="rekening"
        title="Rekening kamu apa aja?"
        description="Cuma rekening tempat duit disimpan. E-wallet nggak usah: top up ke ShopeePay dicatat sebagai pengeluaran."
        footer={
          <>
            <FormError error={mutation.error} />
            <SetupPrimaryButton type="submit" pending={mutation.isPending}>
              Lanjut ke gajian
            </SetupPrimaryButton>
          </>
        }
      >
        {DEFAULT_WALLETS.map((preset) => {
          const saved = wallets.find((w) => w.name.toLowerCase() === preset.name.toLowerCase())
          return (
            <fieldset key={preset.name} className="m-0 flex flex-col gap-2.5 rounded-xl border border-border bg-surface px-4 py-3.5">
              <legend className="sr-only">{preset.name}</legend>
              <div className="flex items-baseline justify-between">
                <h2 className="text-lg font-extrabold">{preset.name}</h2>
                {preset.note && <span className="text-xs font-semibold">{preset.note}</span>}
              </div>
              <label className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
                Dipakai buat
                <input name={`${preset.name}:role`} defaultValue={saved?.role ?? preset.role} className={fieldClass} />
              </label>
              <label className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
                4 digit rekening
                <input
                  name={`${preset.name}:last4`}
                  defaultValue={saved?.last4 ?? ''}
                  inputMode="numeric"
                  pattern="[0-9]{4}"
                  maxLength={4}
                  placeholder="0000"
                  title="4 digit terakhir nomor rekening"
                  className={fieldClass}
                />
              </label>
              <label className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
                Saldo sekarang
                <RupiahInput name={`${preset.name}:balance`} defaultValue={saved?.openingBalance ?? 0} placeholder="0" className="w-40 text-sm" />
              </label>
            </fieldset>
          )
        })}
        <p className="text-xs leading-normal text-muted-foreground">
          4 digit itu yang bikin transfer BCA → rekening BLU kamu kebaca sebagai pindah rekening sendiri, bukan pengeluaran.
        </p>
      </SetupShell>
    </form>
  )
}
