import { useRouteContext } from '@tanstack/react-router'
import { useState } from 'react'
import { icons } from '@/constants/icons'
import { usePushStatus } from '../lib/push'
import { useEnablePush } from './use-enable-push'

const BellIcon = icons.notifications
const CloseIcon = icons.close
const DISMISS_KEY = 'catat:reminder-card-dismissed'

/**
 * Kartu sekali di Beranda: tawarkan notifikasi cuma kalau app terpasang di Home Screen dan izin
 * belum pernah ditanya (PRD bagian 11). Ditutup = nggak muncul lagi di HP ini; tetap bisa
 * dinyalakan dari Pengaturan → Notifikasi.
 */
export function EnableRemindersCard() {
  const { user } = useRouteContext({ from: '/_app' })
  const status = usePushStatus()
  const [hidden, setHidden] = useState(false)
  const push = useEnablePush(() => setHidden(true))

  // status null = SSR/hydrate; localStorage baru dibaca di client.
  if (!user.canUsePush || status !== 'default' || hidden || localStorage.getItem(DISMISS_KEY)) return null

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, '1')
    setHidden(true)
  }

  return (
    <section aria-labelledby="reminders-card" className="flex items-start gap-3 rounded-lg border border-border bg-surface p-4">
      <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary-subtle text-primary">
        <BellIcon size={22} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 id="reminders-card" className="text-base font-extrabold">
          Nyalakan pengingat
        </h2>
        <p className="text-sm text-muted-foreground">Diingetin pas mau gajian, dan kalau 3 hari lupa nyatet.</p>
        <button
          type="button"
          onClick={push.enable}
          disabled={push.isPending}
          className="mt-1 min-h-11 w-fit cursor-pointer text-sm font-bold text-primary disabled:opacity-60"
        >
          {push.isPending ? 'Menyalakan…' : 'Nyalakan notifikasi'}
        </button>
        {push.error && (
          <p role="alert" className="text-sm font-bold text-danger">
            {push.error.message}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Tutup pengingat notifikasi"
        className="-mt-2 -mr-2 flex size-11 shrink-0 cursor-pointer items-center justify-center text-muted-foreground"
      >
        <CloseIcon size={20} aria-hidden />
      </button>
    </section>
  )
}
