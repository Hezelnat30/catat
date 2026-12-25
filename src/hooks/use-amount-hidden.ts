import { useSyncExternalStore } from 'react'
import { formatRupiah, maskRupiah } from '@/lib/money'

const STORAGE_KEY = 'catat:amount-hidden'
const listeners = new Set<() => void>()

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  return () => {
    listeners.delete(onChange)
  }
}

function getSnapshot() {
  return localStorage.getItem(STORAGE_KEY) === '1'
}

function toggleAmountHidden() {
  localStorage.setItem(STORAGE_KEY, getSnapshot() ? '0' : '1')
  for (const notify of listeners) notify()
}

/** Preferensi sembunyikan nominal, per device. Server dianggap tersembunyi biar angka nggak sempat kelihatan. */
export function useAmountHidden() {
  const hidden = useSyncExternalStore(subscribe, getSnapshot, () => true)
  return [hidden, toggleAmountHidden] as const
}

/** `formatRupiah` yang ikut preferensi sembunyikan nominal. */
export function useMoneyFormatter() {
  const [hidden] = useAmountHidden()
  return (amount: number) => (hidden ? maskRupiah(formatRupiah(amount)) : formatRupiah(amount))
}
