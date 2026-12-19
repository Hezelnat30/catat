import { Select } from '@/components/ui/select'
import type { WalletBalance } from '@/features/transactions/types'

type WalletFieldProps = {
  id: string
  label: string
  hint?: string
  wallets: WalletBalance[]
  value: string
  onChange: (walletId: string) => void
}

/** Baris rekening: selalu `<select>` native (keputusan owner, satu perilaku di semua kondisi). */
export function WalletField({ id, label, hint, wallets, value, onChange }: WalletFieldProps) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-3 px-4">
      <label htmlFor={id} className="flex flex-col">
        <span className="text-sm text-muted-foreground">{label}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </label>
      <Select id={id} value={value} onChange={(event) => onChange(event.currentTarget.value)} className="h-10 min-w-28 text-sm">
        {!value && (
          <option value="" disabled>
            Pilih
          </option>
        )}
        {wallets.map((wallet) => (
          <option key={wallet.id} value={wallet.id}>
            {wallet.name}
          </option>
        ))}
      </Select>
    </div>
  )
}
