import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { cn } from '@/lib/cn'
import { rotateToken } from '../server/rotate-token'
import type { ShortcutConnection } from '../types'

function CopyButton({ token }: { token: string }) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    await navigator.clipboard.writeText(token)
    setCopied(true)
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="flex h-11 cursor-pointer items-center justify-center rounded-md bg-primary text-sm font-bold text-on-brand"
    >
      {copied ? 'Tersalin' : 'Salin kode'}
    </button>
  )
}

type ShortcutConnectionCardProps = { initial: ShortcutConnection }

/**
 * Satu kartu: kode + status. Kode utuh & tombol Salin cuma muncul sekali setelah kode dibuat;
 * setelah itu kode tampil di-mask dan satu-satunya aksi adalah buat kode baru (PRD bagian 7.3).
 */
export function ShortcutConnectionCard({ initial }: ShortcutConnectionCardProps) {
  const mutation = useMutation({ mutationFn: () => rotateToken() })
  const connection = mutation.data ?? initial

  function handleRotate() {
    if (window.confirm('Buat kode baru? Shortcut yang pakai kode lama langsung berhenti.')) {
      mutation.mutate()
    }
  }

  return (
    <section
      aria-label="Koneksi Shortcut"
      className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4"
    >
      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold text-muted-foreground">Kode koneksi</p>
        <code className="font-mono text-base font-bold break-all">
          {connection.token ?? connection.hint}
        </code>
        {connection.token ? (
          <>
            <p className="text-sm text-muted-foreground">
              Cuma bisa disalin sekarang. Setelah halaman ditutup, kode disembunyikan.
            </p>
            <CopyButton token={connection.token} />
          </>
        ) : (
          <button
            type="button"
            onClick={handleRotate}
            disabled={mutation.isPending}
            className="flex h-11 cursor-pointer items-center justify-center rounded-md border border-border text-sm font-bold disabled:opacity-60"
          >
            {mutation.isPending ? 'Membuat kode…' : 'Buat kode baru'}
          </button>
        )}
        {mutation.isError && (
          <p role="alert" className="text-sm font-bold text-danger">
            Gagal bikin kode. Coba lagi.
          </p>
        )}
      </div>

      <div role="status" className="flex items-center gap-2.5 border-t border-border pt-4">
        <span
          aria-hidden
          className={cn(
            'size-2.5 shrink-0 rounded-full',
            connection.connected ? 'bg-success' : 'bg-muted-foreground',
          )}
        />
        <span className="text-sm font-bold">
          {connection.connected ? 'Terhubung' : 'Belum terhubung'}
        </span>
      </div>
    </section>
  )
}
