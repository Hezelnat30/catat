import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/common'
import { Switch } from '@/components/ui/switch'
import { queryKeys } from '@/constants/query-keys'
import { enablePush, requestPushPermission, usePushStatus } from '../lib/push'
import { notificationPrefsQueryOptions } from '../queries'
import { updateNotificationPrefs } from '../server/notification-settings'
import type { NotificationKind, NotificationPrefs, PushStatus } from '../types'

const KINDS: { kind: NotificationKind; title: string; detail: string }[] = [
  { kind: 'payday_soon', title: '3 hari sebelum gajian', detail: 'Pengingat cek rencana anggaran siklus depan' },
  { kind: 'payday', title: 'Hari gajian', detail: 'Kalau gaji belum dikonfirmasi' },
  { kind: 'idle', title: 'Lupa nyatet', detail: 'Kalau 3 hari nggak ada catatan sama sekali' },
]

/** Kondisi yang bikin toggle nggak bisa dinyalakan dari app: cuma satu baris penjelasan. */
const BLOCKED_TEXT: Partial<Record<PushStatus, string>> = {
  'not-installed': 'Pasang Catat ke Home Screen dulu buat dapat notifikasi.',
  unsupported: 'HP ini belum bisa menerima notifikasi dari web. iPhone butuh iOS 16.4 ke atas.',
  'no-key': 'Notifikasi belum siap di server. Coba lagi nanti.',
  denied: 'Izin notifikasi mati. Nyalakan di Pengaturan HP → Notifikasi → Catat.',
}

const ALL_OFF: NotificationPrefs = { payday_soon: false, payday: false, idle: false }

/**
 * Pengaturan → Notifikasi (PRD bagian 11). Izin menempel di toggle, tanpa tombol terpisah:
 * - izin sudah ada → toggle = nilai di database
 * - izin belum ditanya → toggle tampil mati; menyalakan satu = minta izin di tap itu, lalu
 *   simpan cuma jenis itu yang nyala (sesuai yang user lihat)
 * - izin ditolak / bukan Home Screen → toggle mati & nonaktif + satu baris penjelasan
 *   (popup izin nggak bisa dimunculkan ulang dari app setelah ditolak)
 * Toggle di database berlaku untuk akun (semua HP); izin per HP.
 */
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

  // Izin dulu, baru simpan toggle: kalau izin ditolak, database nggak berubah.
  const enable = useMutation({
    mutationFn: async ({ permission, kind }: { permission: Promise<NotificationPermission>; kind: NotificationKind }) => {
      await enablePush(permission)
      return kind
    },
    onSuccess: (kind) => save.mutate({ ...ALL_OFF, [kind]: true }),
  })

  const granted = status === 'granted'
  const blockedText = status ? BLOCKED_TEXT[status] : undefined

  function handleChange(kind: NotificationKind, checked: boolean) {
    if (granted) {
      save.mutate({ ...prefs, [kind]: checked })
      return
    }
    // Belum ditanya: requestPermission harus sinkron di tap (syarat iOS).
    if (status === 'default' && checked) enable.mutate({ permission: requestPushPermission(), kind })
  }

  const error = enable.error ?? save.error

  return (
    <div className="flex flex-col gap-4 py-6">
      <PageHeader title="Notifikasi" back={{ to: '/settings', label: 'Pengaturan' }} />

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
                checked={granted ? prefs[kind] : false}
                labelledBy={`notify-${kind}`}
                disabled={status === null || Boolean(blockedText) || enable.isPending}
                onCheckedChange={(checked) => handleChange(kind, checked)}
              />
            </li>
          ))}
        </ul>
        <p className="px-1 text-sm text-muted-foreground">
          {blockedText ?? 'Paling banyak satu notifikasi sehari, sekitar jam 8 pagi.'}
        </p>
        {error && (
          <p role="alert" className="px-1 text-sm font-bold text-danger">
            {error.message}
          </p>
        )}
      </section>
    </div>
  )
}
