import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { queryKeys } from '@/constants/query-keys'
import { usePushStatus } from '../lib/push'
import { notificationPrefsQueryOptions } from '../queries'
import { updateNotificationPrefs } from '../server/notification-settings'
import { sendTestPush } from '../server/send-test-push'
import type { NotificationKind, NotificationPrefs, PushStatus } from '../types'
import { useEnablePush } from './use-enable-push'

const KINDS: { kind: NotificationKind; title: string; detail: string }[] = [
  { kind: 'payday_soon', title: '3 hari sebelum gajian', detail: 'Pengingat cek rencana anggaran siklus depan' },
  { kind: 'payday', title: 'Hari gajian', detail: 'Kalau gaji belum dikonfirmasi' },
  { kind: 'idle', title: 'Lupa nyatet', detail: 'Kalau 3 hari nggak ada catatan sama sekali' },
]

const STATUS_TEXT: Record<Exclude<PushStatus, 'default' | 'granted'>, string> = {
  'not-installed': 'Notifikasi cuma bisa dinyalakan dari app yang dipasang di Home Screen.',
  unsupported: 'HP ini belum bisa menerima notifikasi dari web. iPhone butuh iOS 16.4 ke atas.',
  'no-key': 'Notifikasi belum siap di server. Coba lagi nanti.',
  denied: 'Izin notifikasi ditolak. Nyalakan lagi di Pengaturan HP → Notifikasi → Catat.',
}

/** Jalur cron harian tapi cuma untuk akun ini, dikirim 10 detik setelah tap. */
function TestPushButton() {
  const test = useMutation({ mutationFn: () => sendTestPush() })

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="outline"
        className="h-11 text-sm font-bold"
        disabled={test.isPending}
        onClick={() => test.mutate()}
      >
        {test.isPending ? 'Dikirim 10 detik lagi…' : 'Tes notifikasi'}
      </Button>
      <p role="status" className="text-sm text-muted-foreground">
        {test.isPending
          ? 'Keluar ke Home Screen sekarang (jangan tutup paksa app), notif masuk sebentar lagi.'
          : test.data
            ? test.data.plannedKind
              ? 'Terkirim: pengingat yang jatuh tempo hari ini, versi tes.'
              : 'Terkirim. Hari ini belum ada pengingat yang jatuh tempo.'
            : 'Kirim notif ke HP ini lewat jalur yang sama dengan pengingat harian.'}
      </p>
      {test.error && (
        <p role="alert" className="text-sm font-bold text-danger">
          {test.error.message}
        </p>
      )}
    </div>
  )
}

function DeviceStatus({ status }: { status: PushStatus | null }) {
  const push = useEnablePush()
  if (status === null) return null

  if (status === 'default' || status === 'granted') {
    return (
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
        <p className="text-sm">
          {status === 'granted'
            ? 'Notifikasi nyala di HP ini. Kalau pengingat nggak pernah masuk, daftarkan ulang.'
            : 'Nyalakan supaya pengingat masuk ke HP ini, walau app lagi ditutup.'}
        </p>
        <Button
          type="button"
          variant={status === 'granted' ? 'outline' : 'default'}
          className="h-11 text-sm font-bold"
          disabled={push.isPending}
          onClick={push.enable}
        >
          {push.isPending ? 'Menyalakan…' : status === 'granted' ? 'Daftarkan ulang HP ini' : 'Nyalakan notifikasi'}
        </Button>
        {push.error && (
          <p role="alert" className="text-sm font-bold text-danger">
            {push.error.message}
          </p>
        )}
        {status === 'granted' && <TestPushButton />}
      </div>
    )
  }

  return <p className="rounded-lg border border-border bg-surface p-4 text-sm text-muted-foreground">{STATUS_TEXT[status]}</p>
}

/** Pengaturan → Notifikasi (PRD bagian 11): izin di HP ini + toggle per jenis (berlaku di semua HP). */
export function NotificationSettingsScreen() {
  const { data: prefs } = useSuspenseQuery(notificationPrefsQueryOptions())
  const status = usePushStatus()
  const queryClient = useQueryClient()

  const save = useMutation({
    mutationFn: (next: NotificationPrefs) => updateNotificationPrefs({ data: next }),
    // Optimistic: switch langsung pindah, balik lagi kalau gagal.
    onMutate: (next) => {
      const previous = queryClient.getQueryData<NotificationPrefs>(queryKeys.notificationPrefs)
      queryClient.setQueryData(queryKeys.notificationPrefs, next)
      return { previous }
    },
    onError: (_error, _next, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.notificationPrefs, context.previous)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.notificationPrefs }),
  })

  return (
    <div className="flex flex-col gap-4 py-6">
      <PageHeader title="Notifikasi" back={{ to: '/settings', label: 'Pengaturan' }} />
      <DeviceStatus status={status} />

      <section aria-labelledby="notification-kinds" className="flex flex-col gap-2">
        <h2 id="notification-kinds" className="px-1 text-sm font-extrabold">
          Pengingat
        </h2>
        <ul className="m-0 flex list-none flex-col rounded-lg border border-border bg-surface p-0">
          {KINDS.map(({ kind, title, detail }) => (
            <li key={kind} className="flex items-center gap-3 border-b border-border py-2 pr-2 pl-4 last:border-b-0">
              <div className="flex min-w-0 flex-1 flex-col">
                <span id={`notify-${kind}`} className="text-base font-bold">
                  {title}
                </span>
                <span className="text-sm text-muted-foreground">{detail}</span>
              </div>
              <Switch
                checked={prefs[kind]}
                labelledBy={`notify-${kind}`}
                onCheckedChange={(checked) => save.mutate({ ...prefs, [kind]: checked })}
              />
            </li>
          ))}
        </ul>
        <p className="px-1 text-sm text-muted-foreground">Paling banyak satu notifikasi sehari, sekitar jam 8 pagi.</p>
        {save.error && (
          <p role="alert" className="px-1 text-sm font-bold text-danger">
            {save.error.message}
          </p>
        )}
      </section>
    </div>
  )
}
