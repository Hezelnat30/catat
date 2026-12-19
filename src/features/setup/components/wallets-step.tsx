import { useMutation } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { type ChangeEvent, type FormEvent, useState } from 'react'
import { RupiahInput } from '@/components/forms'
import { Select } from '@/components/ui/select'
import { icons } from '@/constants/icons'
import { useMasterData } from '@/features/master-data'
import { parseRupiahInput } from '@/lib/money'
import { DEFAULT_BANK_CODES, SETUP_PATHS } from '../constants'
import { saveSetupWallets, type WalletInput } from '../server/save-setup'
import type { SetupWallet } from '../types'
import { FormError, SetupPrimaryButton, SetupShell } from './setup-shell'

const RemoveIcon = icons.close

const listFormat = new Intl.ListFormat('id-ID', { type: 'conjunction' })

type WalletsStepProps = { wallets: SetupWallet[]; receiptBanks: string[] }

/** Langkah 1: rekening (dari master data bank) + saldo sekarang. Nomor rekening nggak ditanya. */
export function WalletsStep({ wallets, receiptBanks }: WalletsStepProps) {
  const navigate = useNavigate()
  const banks = useMasterData('bank')
  const [codes, setCodes] = useState(() => {
    const saved = wallets.flatMap((w) => (w.bankCode ? [w.bankCode] : []))
    return saved.length ? saved : DEFAULT_BANK_CODES
  })
  const mutation = useMutation({
    mutationFn: (data: WalletInput[]) => saveSetupWallets({ data }),
    onSuccess: () => navigate({ to: SETUP_PATHS.gajian }),
  })

  const bankName = (code: string) => banks.find((b) => b.code === code)?.name ?? code
  const available = banks.filter((b) => !codes.includes(b.code))

  function handleAdd(event: ChangeEvent<HTMLSelectElement>) {
    const code = event.currentTarget.value
    event.currentTarget.value = ''
    if (code) setCodes((current) => [...current, code])
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    mutation.mutate(
      codes.map((bankCode) => ({
        bankCode,
        openingBalance: parseRupiahInput(String(form.get(`${bankCode}:balance`) ?? '')),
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
          {codes.map((code) => {
            const name = bankName(code)
            const saved = wallets.find((w) => w.bankCode === code)
            return (
              <li key={code} className="flex min-h-15 items-center gap-2 border-b border-border pl-4 last:border-b-0">
                <label htmlFor={`balance-${code}`} className="min-w-0 flex-1 truncate text-base font-extrabold">
                  {name}
                </label>
                <RupiahInput
                  id={`balance-${code}`}
                  name={`${code}:balance`}
                  defaultValue={saved?.openingBalance ?? 0}
                  placeholder="0"
                  aria-label={`Saldo ${name} sekarang`}
                  className="w-36"
                />
                {codes.length > 1 ? (
                  <button
                    type="button"
                    aria-label={`Hapus ${name}`}
                    onClick={() => setCodes((current) => current.filter((c) => c !== code))}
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
            {available.map((bank) => (
              <option key={bank.code} value={bank.code}>
                {bank.name}
              </option>
            ))}
          </Select>
        )}

        {receiptBanks.length > 0 && (
          <p className="text-xs leading-normal text-muted-foreground">
            Struk yang langsung kebaca otomatis baru dari {listFormat.format(receiptBanks)}. Struk bank lain tetap masuk
            draft, tinggal pilih rekening dan posnya.
          </p>
        )}
      </SetupShell>
    </form>
  )
}
