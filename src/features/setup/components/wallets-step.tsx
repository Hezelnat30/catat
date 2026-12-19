import { useMutation } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { type ChangeEvent, type FormEvent, useState } from 'react'
import { RupiahInput } from '@/components/forms'
import { Select } from '@/components/ui/select'
import { icons } from '@/constants/icons'
import { parseRupiahInput } from '@/lib/money'
import { BANK_OPTIONS, DEFAULT_WALLET_NAMES, PARSED_BANKS, SETUP_PATHS } from '../constants'
import { saveSetupWallets, type WalletInput } from '../server/save-setup'
import type { SetupWallet } from '../types'
import { FormError, SetupPrimaryButton, SetupShell } from './setup-shell'

const RemoveIcon = icons.close

/** Langkah 1: rekening yang dipakai + saldo sekarang. Nomor rekening sengaja nggak ditanya. */
export function WalletsStep({ wallets }: { wallets: SetupWallet[] }) {
  const navigate = useNavigate()
  const [names, setNames] = useState(() => (wallets.length ? wallets.map((w) => w.name) : DEFAULT_WALLET_NAMES))
  const mutation = useMutation({
    mutationFn: (data: WalletInput[]) => saveSetupWallets({ data }),
    onSuccess: () => navigate({ to: SETUP_PATHS.gajian }),
  })

  const taken = new Set(names.map((name) => name.toLowerCase()))
  const available = BANK_OPTIONS.map((option) => ({
    ...option,
    names: option.names.filter((name) => !taken.has(name.toLowerCase())),
  })).filter((option) => option.names.length > 0)

  function handleAdd(event: ChangeEvent<HTMLSelectElement>) {
    const name = event.currentTarget.value
    event.currentTarget.value = ''
    if (name) setNames((current) => [...current, name])
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    mutation.mutate(
      names.map((name) => ({
        name,
        openingBalance: parseRupiahInput(String(form.get(`${name}:balance`) ?? '')),
      })),
    )
  }

  return (
    <form onSubmit={handleSubmit} className="contents">
      <SetupShell
        step="rekening"
        title="Rekening yang dipakai"
        description="Isi saldo sekarang di tiap rekening. E-wallet nggak usah, top up dicatat sebagai pengeluaran."
        footer={
          <>
            <FormError error={mutation.error} />
            <SetupPrimaryButton type="submit" pending={mutation.isPending}>
              Lanjut ke gajian
            </SetupPrimaryButton>
          </>
        }
      >
        <ul className="m-0 flex list-none flex-col rounded-xl border border-border bg-surface p-0">
          {names.map((name) => {
            const saved = wallets.find((w) => w.name.toLowerCase() === name.toLowerCase())
            return (
              <li key={name} className="flex min-h-15 items-center gap-2 border-b border-border pl-4 last:border-b-0">
                <label htmlFor={`balance-${name}`} className="min-w-0 flex-1 truncate text-base font-extrabold">
                  {name}
                </label>
                <RupiahInput
                  id={`balance-${name}`}
                  name={`${name}:balance`}
                  defaultValue={saved?.openingBalance ?? 0}
                  placeholder="0"
                  aria-label={`Saldo ${name} sekarang`}
                  className="w-36"
                />
                {names.length > 1 ? (
                  <button
                    type="button"
                    aria-label={`Hapus ${name}`}
                    onClick={() => setNames((current) => current.filter((n) => n !== name))}
                    className="flex size-11 shrink-0 cursor-pointer items-center justify-center text-muted-foreground"
                  >
                    <RemoveIcon size={18} aria-hidden />
                  </button>
                ) : (
                  <span aria-hidden className="w-3 shrink-0" />
                )}
              </li>
            )
          })}
        </ul>

        {available.length > 0 && (
          <Select defaultValue="" onChange={handleAdd} aria-label="Tambah rekening" className="h-11 text-sm">
            <option value="" disabled>
              + Tambah rekening
            </option>
            {available.map((option) => (
              <optgroup key={option.group} label={option.group}>
                {option.names.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        )}

        <p className="text-xs leading-normal text-muted-foreground">
          Struk yang langsung kebaca otomatis baru dari {PARSED_BANKS}. Struk bank lain tetap masuk draft, tinggal
          pilih rekening dan posnya.
        </p>
      </SetupShell>
    </form>
  )
}
