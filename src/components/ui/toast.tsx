import { useSyncExternalStore } from 'react'

export type ToastData = {
  title: string
  description?: string
  action?: { label: string; onClick: () => void }
}

type ToastState = (ToastData & { id: number }) | null

let current: ToastState = null
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

/** Tampilkan toast (satu sekaligus), hilang sendiri setelah `durationMs`. */
export function showToast(toast: ToastData, durationMs = 5000) {
  clearTimeout(timer)
  current = { ...toast, id: Date.now() }
  emit()
  timer = setTimeout(hideToast, durationMs)
}

export function hideToast() {
  clearTimeout(timer)
  current = null
  emit()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Dipasang sekali di layout app, di atas bottom nav. */
export function Toaster() {
  const toast = useSyncExternalStore(subscribe, () => current, () => null)
  if (!toast) return null

  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+76px)] z-40 mx-auto flex max-w-md items-center gap-3 rounded-lg bg-foreground py-2.5 pr-2.5 pl-4 text-on-brand shadow-lg"
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <strong className="text-sm">{toast.title}</strong>
        {toast.description && <span className="truncate text-xs text-on-brand/75">{toast.description}</span>}
      </span>
      {toast.action && (
        <button
          type="button"
          onClick={() => {
            toast.action?.onClick()
            hideToast()
          }}
          className="h-11 shrink-0 cursor-pointer rounded-md bg-on-brand/10 px-3.5 text-sm font-bold"
        >
          {toast.action.label}
        </button>
      )}
    </div>
  )
}
