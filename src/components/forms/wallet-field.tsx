import type { FieldPath, FieldValues } from 'react-hook-form'
import type { WalletBalance } from '@/features/transactions/types'
import { FormSelect } from './form-select'

type WalletFieldProps<T extends FieldValues> = {
  name: FieldPath<T>
  label: string
  hint?: string
  wallets: WalletBalance[]
  onValueChange?: (walletId: string) => void
}

/** Baris rekening = `FormSelect` berisi daftar rekening (native, keputusan owner). */
export function WalletField<T extends FieldValues>({ name, label, hint, wallets, onValueChange }: WalletFieldProps<T>) {
  return (
    <FormSelect<T>
      name={name}
      label={label}
      hint={hint}
      onValueChange={onValueChange}
      options={wallets.map((wallet) => ({ value: wallet.id, label: wallet.name }))}
    />
  )
}
