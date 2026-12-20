import { useMutation } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { type ChangeEvent, type FormEvent, useState } from 'react'
import { RupiahInput } from '@/components/common/forms'
import { Select } from '@/components/ui/select'
import { icons } from '@/constants/icons'
import { useMasterData } from '@/features/master-data'
import { parseRupiahInput } from '@/lib/money'
import { DEFAULT_BANK_CODES, DEFAULT_SAVINGS_NAME, SETUP_PATHS } from '../constants'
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
    const saved = wallets.flatMap((w) => (w.kind === 'regular' && w.bankCode ? [w.bankCode] : []))
    return saved.length ? saved : DEFAULT_BANK_CODES
  })
  // Rekening tabungan: tanpa bank, nama bebas. Setup pertama kali langsung ada satu "Tabungan".
  const [savings, setSavings] = useState(() => {
    const saved = wallets.filter((w) => w.kind === 'savings').map((w) => ({ key: w.id, name: w.name, balance: w.openingBalance }))
    return saved.length || wallets.length ? saved : [{ key: 'new-0', name: DEFAULT_SAVINGS_NAME, balance: 0 }]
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
    mutation.mutate([
      ...codes.map((bankCode) => ({
        kind: 'regular' as const,
        bankCode,
        openingBalance: parseRupiahInput(String(form.get(`${bankCode}:balance`) ?? '')),
      })),
      ...savings.map((item) => ({
        kind: 'savings' as const,
        name: String(form.get(`savings:${item.key}:name`) ?? '').trim(),
        openingBalance: parseRupiahInput(String(form.get(`savings:${item.key}:balance`) ?? '')),
      })),
    ])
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

        <section className="flex flex-col gap-2">
          <h2 className="px-1 text-sm font-extrabold">Tabungan</h2>
          <p className="px-1 text-sm leading-normal text-muted-foreground">
            Rekening khusus nabung (misal blu Saving, Jago, atau deposito). Saldonya dipisah dari uang yang bisa dipakai,
            dan uang yang kamu pindahin ke sini masuk ke pos tabungan di Anggaran.
          </p>
          {savings.length > 0 && (
            <ul className="m-0 flex list-none flex-col rounded-xl border border-border bg-surface p-0">
              {savings.map((item, index) => (
                <li key={item.key} className="flex min-h-15 items-center gap-2 border-b border-border pl-4 last:border-b-0">
                  <input
                    name={`savings:${item.key}:name`}
                    defaultValue={item.name}
                    required
                    maxLength={40}
                    aria-label={`Nama tabungan ${index + 1}`}
                    className="h-11 min-w-0 flex-1 bg-transparent text-base font-extrabold outline-none"
                  />
                  <RupiahInput
                    name={`savings:${item.key}:balance`}
                    defaultValue={item.balance}
                    placeholder="0"
                    aria-label={`Saldo ${item.name || 'tabungan'} sekarang`}
                    className="w-36"
                  />
                  <button
                    type="button"
                    aria-label={`Hapus ${item.name || 'tabungan'}`}
                    onClick={() => setSavings((current) => current.filter((s) => s.key !== item.key))}
                    className="flex size-11 shrink-0 cursor-pointer items-center justify-center text-muted-foreground"
                  >
                    <RemoveIcon size={18} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() =>
              setSavings((current) => [...current, { key: `new-${Date.now()}`, name: current.length ? '' : DEFAULT_SAVINGS_NAME, balance: 0 }])
            }
            className="h-11 cursor-pointer rounded-xl border border-dashed border-input text-sm font-bold text-primary"
          >
            + Tambah tabungan
          </button>
        </section>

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
