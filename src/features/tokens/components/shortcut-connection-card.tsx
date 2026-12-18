import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { queryKeys } from '@/constants/query-keys'
import { cn } from '@/lib/cn'
import { formatJakartaDateTime } from '@/lib/date'
import { shortcutConnectionQueryOptions } from '../queries'
import { rotateToken } from '../server/rotate-token'
import type { ShortcutConnection } from '../types'

type Status = { tone: 'success' | 'warning' | 'muted'; label: string; detail: string }

function getStatus(connection: ShortcutConnection | null): Status {
  if (!connection) {
    return { tone: 'muted', label: 'Belum terhubung', detail: 'Buat kode, lalu pasang di Shortcut.' }
  }
  if (!connection.lastUsedAt) {
    return { tone: 'warning', label: 'Menunggu Shortcut', detail: 'Kode siap. Coba Back Tap sekali.' }
  }
  return {
    tone: 'success',
    label: 'Terhubung',
    detail: `Terakhir kirim struk ${formatJakartaDateTime(connection.lastUsedAt)}`,
  }
}

const dotTone = { success: 'bg-success', warning: 'bg-warning', muted: 'bg-muted-foreground' }

function CopyableToken({ token }: { token: string }) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    await navigator.clipboard.writeText(token)
    setCopied(true)
  }

  return (
    <div className="flex flex-col gap-2 rounded-md bg-primary-subtle p-3">
      <code className="font-mono text-sm break-all">{token}</code>
      <p className="text-sm text-muted-foreground">
        Cuma tampil sekali. Salin, lalu tempel di Shortcut “Catat”.
      </p>
      <button
        type="button"
        onClick={handleCopy}
        className="flex h-11 cursor-pointer items-center justify-center rounded-md bg-primary text-sm font-bold text-on-brand"
      >
        {copied ? 'Tersalin' : 'Salin kode'}
      </button>
    </div>
  )
}

/** Pengaturan → Shortcut: satu kartu koneksi, kode, dan status (PRD bagian 7.3). */
export function ShortcutConnectionCard() {
  const queryClient = useQueryClient()
  const { data: connection } = useSuspenseQuery(shortcutConnectionQueryOptions())
  const mutation = useMutation({
    mutationFn: () => rotateToken(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.shortcutConnection }),
  })
  // Token asli cuma ada di memori halaman ini, sekali setelah dibuat/diganti.
  const issuedToken = mutation.data?.token ?? null
  const status = getStatus(connection)

  function handleRotate() {
    if (connection && !window.confirm('Ganti kode? Shortcut yang pakai kode lama langsung berhenti.')) {
      return
    }
    mutation.mutate()
  }

  return (
    <section aria-label="Koneksi Shortcut" className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-bold text-muted-foreground">Kode koneksi</p>
        {issuedToken ? (
          <CopyableToken token={issuedToken} />
        ) : (
          <p className="font-mono text-base font-bold">{connection?.hint ?? 'Belum ada'}</p>
        )}
      </div>

      {mutation.isError && (
        <p role="alert" className="text-sm font-bold text-danger">
          Gagal bikin kode. Coba lagi.
        </p>
      )}
      {!issuedToken && (
        <button
          type="button"
          onClick={handleRotate}
          disabled={mutation.isPending}
          className={cn(
            'flex h-11 cursor-pointer items-center justify-center rounded-md text-sm font-bold disabled:opacity-60',
            connection ? 'border border-border text-foreground' : 'bg-primary text-on-brand',
          )}
        >
          {mutation.isPending ? 'Membuat kode…' : connection ? 'Ganti kode koneksi' : 'Buat kode koneksi'}
        </button>
      )}

      <div className="flex items-start gap-2.5 border-t border-border pt-4" role="status">
        <span className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', dotTone[status.tone])} aria-hidden />
        <div className="flex flex-col">
          <span className="text-sm font-bold">{status.label}</span>
          <span className="text-sm text-muted-foreground">{status.detail}</span>
        </div>
      </div>
    </section>
  )
}
