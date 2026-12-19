import { useMutation } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import type { FormEvent } from 'react'
import { RupiahInput } from '@/components/forms'
import { parseRupiahInput } from '@/lib/money'
import { DEFAULT_WALLETS, SETUP_PATHS } from '../constants'
import { saveSetupWallets, type WalletInput } from '../server/save-setup'
import type { SetupWallet } from '../types'
import { FormError, SetupPrimaryButton, SetupShell } from './setup-shell'

/** Langkah 1: saldo sekarang di BCA & BLU. Nomor rekening sengaja nggak ditanya. */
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
        openingBalance: parseRupiahInput(String(form.get(`${name}:balance`) ?? '')),
      })),
    )
  }

  return (
    <form onSubmit={handleSubmit} className="contents">
      <SetupShell
        step="rekening"
        title="Saldo rekening sekarang"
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
        <div className="flex flex-col rounded-xl border border-border bg-surface">
          {DEFAULT_WALLETS.map(({ name }) => {
            const saved = wallets.find((w) => w.name.toLowerCase() === name.toLowerCase())
            return (
              <label
                key={name}
                className="flex min-h-15 items-center justify-between gap-3 border-b border-border px-4 last:border-b-0"
              >
                <span className="text-lg font-extrabold">{name}</span>
                <RupiahInput
                  name={`${name}:balance`}
                  defaultValue={saved?.openingBalance ?? 0}
                  placeholder="0"
                  aria-label={`Saldo ${name} sekarang`}
                  className="w-44"
                />
              </label>
            )
          })}
        </div>
        <p className="text-xs leading-normal text-muted-foreground">
          Saldo dipakai sebagai titik awal. Setelah ini saldo dihitung dari transaksi yang dicatat.
        </p>
      </SetupShell>
    </form>
  )
}
