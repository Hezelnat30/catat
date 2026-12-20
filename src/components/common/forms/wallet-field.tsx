import type { WalletBalance } from '@/features/transactions/types'
import { FormSelect } from './form-select'

type WalletFieldProps = {
  name: string
  label: string
  hint?: string
  wallets: WalletBalance[]
  onValueChange?: (walletId: string) => void
}

/** Baris rekening = `FormSelect` berisi daftar rekening (native, keputusan owner). */
export function WalletField({ name, label, hint, wallets, onValueChange }: WalletFieldProps) {
  return (
    <FormSelect
      name={name}
      label={label}
      hint={hint}
      onValueChange={onValueChange}
      options={wallets.map((wallet) => ({ value: wallet.id, label: wallet.name }))}
    />
  )
}
