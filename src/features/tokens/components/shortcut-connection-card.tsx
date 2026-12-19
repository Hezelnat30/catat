import { useMutation } from '@tanstack/react-query'
import { cn } from '@/lib/cn'
import { connectShortcut } from '../lib/connect-shortcut'
import type { ShortcutConnection } from '../types'

type ShortcutConnectionCardProps = { initial: ShortcutConnection }

/**
 * Pengaturan → Shortcut: status + "Hubungkan ulang". Kode koneksi nggak pernah ditampilkan;
 * menghubungkan ulang membuat kode baru (yang lama dicabut) dan langsung mengirimnya ke
 * Shortcut lewat `run-shortcut` (PRD bagian 7.3).
 */
export function ShortcutConnectionCard({ initial }: ShortcutConnectionCardProps) {
  const mutation = useMutation({ mutationFn: () => connectShortcut(initial.token) })

  function handleConnect() {
    if (
      initial.connected &&
      !window.confirm('Hubungkan ulang? Shortcut di HP lain yang pakai koneksi lama langsung berhenti.')
    ) {
      return
    }
    mutation.mutate()
  }

  return (
    <section aria-label="Koneksi Shortcut" className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4">
      <div role="status" className="flex items-center gap-2.5">
        <span
          aria-hidden
          className={cn('size-2.5 shrink-0 rounded-full', initial.connected ? 'bg-success' : 'bg-muted-foreground')}
        />
        <span className="text-sm font-bold">{initial.connected ? 'Terhubung' : 'Belum terhubung'}</span>
      </div>

      <button
        type="button"
        onClick={handleConnect}
        disabled={mutation.isPending}
        className="flex h-11 cursor-pointer items-center justify-center rounded-md border border-border text-sm font-bold disabled:opacity-60"
      >
        {mutation.isPending ? 'Menyiapkan…' : initial.connected ? 'Hubungkan ulang' : 'Hubungkan'}
      </button>
      <p className="text-sm text-muted-foreground">
        App Shortcuts bakal kebuka sebentar dan nyimpen koneksi baru. Pakai ini kalau ganti HP atau Shortcut berhenti
        jalan.
      </p>
      {mutation.isError && (
        <p role="alert" className="text-sm font-bold text-danger">
          Gagal menghubungkan. Coba lagi.
        </p>
      )}
    </section>
  )
}
