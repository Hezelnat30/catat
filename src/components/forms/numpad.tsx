import { icons } from '@/constants/icons'

const BackspaceIcon = icons.backspace
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0'] as const

/** Maksimal Rp999.999.999.999 (12 digit). */
const MAX_DIGITS = 12

type NumpadProps = { value: string; onChange: (digits: string) => void }

/** Numpad Tambah manual. `value` = digit tanpa pemisah ("28000"). */
export function Numpad({ value, onChange }: NumpadProps) {
  function press(key: string) {
    const next = (value + key).replace(/^0+/, '')
    if (next.length <= MAX_DIGITS) onChange(next)
  }

  return (
    <div className="grid grid-cols-3 gap-2">
      {KEYS.map((key) => (
        <button
          key={key}
          type="button"
          onClick={() => press(key)}
          className="h-12.5 cursor-pointer rounded-md bg-surface text-2xl font-bold active:bg-muted"
        >
          {key}
        </button>
      ))}
      <button
        type="button"
        aria-label="Hapus angka"
        onClick={() => onChange(value.slice(0, -1))}
        className="flex h-12.5 cursor-pointer items-center justify-center rounded-md bg-muted"
      >
        <BackspaceIcon size={22} aria-hidden />
      </button>
    </div>
  )
}
