import { useMutation, useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { cn } from '@/lib/cn'
import { getConnectionStatus, rotateToken, type ShortcutConnection } from '@/features/tokens'
import { SETUP_PATHS } from '../constants'
import { advanceSetupStep } from '../server/save-setup'
import { FormError, SetupPrimaryButton, SetupShell } from './setup-shell'

const SHORTCUT_URL = import.meta.env.VITE_SHORTCUT_URL

/**
 * Salin kode ke clipboard. Kalau kode utuh belum ada (sudah pernah di-mask), kode baru dibuat
 * dulu; pakai ClipboardItem berisi Promise supaya Safari tetap menganggapnya bagian dari tap.
 */
async function copyCode(existing: string | null): Promise<string | null> {
  if (existing) {
    await navigator.clipboard.writeText(existing)
    return existing
  }
  let issued: string | null = null
  const text = rotateToken().then(({ token }) => {
    issued = token
    return new Blob([token ?? ''], { type: 'text/plain' })
  })
  await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text })])
  return issued
}

/** Langkah 4: satu tombol "Pasang Shortcut" (salin kode + buka link iCloud), status koneksi. */
export function ShortcutStep({ connection }: { connection: ShortcutConnection }) {
  const navigate = useNavigate()
  const [copied, setCopied] = useState(false)
  const status = useQuery({
    queryKey: ['setup', 'connection'],
    queryFn: () => getConnectionStatus(),
    initialData: connection.connected,
    refetchInterval: (query) => (query.state.data ? false : 3000),
  })
  const connected = status.data

  const install = useMutation({
    mutationFn: () => copyCode(connection.token),
    onSuccess: () => {
      setCopied(true)
      if (SHORTCUT_URL) window.location.href = SHORTCUT_URL
    },
  })
  const next = useMutation({
    mutationFn: () => advanceSetupStep({ data: 'back-tap' }),
    onSuccess: () => navigate({ to: SETUP_PATHS['back-tap'] }),
  })

  return (
    <SetupShell
      step="shortcut"
      title="Pasang Shortcut “Catat”"
      description="Shortcut ini yang ambil screenshot, baca teksnya di iPhone, lalu kirim ke Catat."
      footer={
        <>
          <FormError error={next.error} />
          <SetupPrimaryButton type="button" onClick={() => next.mutate()} pending={next.isPending}>
            {connected ? 'Lanjut' : 'Udah dipasang, lanjut'}
          </SetupPrimaryButton>
        </>
      }
    >
      {connected ? (
        <p className="rounded-lg border border-border bg-surface p-4 text-sm">
          Shortcut kamu udah pernah kirim ke Catat. Nggak perlu pasang ulang.
        </p>
      ) : (
        <section className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
          <button
            type="button"
            onClick={() => install.mutate()}
            disabled={install.isPending}
            className="flex h-12 cursor-pointer items-center justify-center rounded-lg bg-primary text-base font-bold text-primary-foreground disabled:opacity-60"
          >
            {install.isPending ? 'Menyiapkan kode…' : SHORTCUT_URL ? 'Pasang Shortcut' : 'Salin kode koneksi'}
          </button>
          {copied && (
            <p role="status" className="text-sm font-bold text-success">
              Kode koneksi tersalin.
            </p>
          )}
          <FormError error={install.error} />
          {SHORTCUT_URL ? (
            <p className="text-sm leading-normal text-muted-foreground">
              Kode koneksi otomatis tersalin, lalu app Shortcuts kebuka. Tap “Tambah Shortcut”, dan waktu ditanya kode
              koneksi, tempel aja.
            </p>
          ) : (
            <ol className="m-0 flex list-decimal flex-col gap-1 pl-5 text-sm leading-normal text-muted-foreground">
              <li>Salin kode koneksi.</li>
              <li>Di app Shortcuts, buka Shortcut “Catat”.</li>
              <li>Tempel kode di aksi Text: <code className="font-mono">Bearer &lt;kode&gt;</code>.</li>
            </ol>
          )}
          <p className="text-xs leading-normal text-muted-foreground">
            Kode ini cuma bisa ngirim draft, nggak bisa baca data kamu. Bisa diganti di Pengaturan → Shortcut.
          </p>
        </section>
      )}

      <div
        role="status"
        className={cn(
          'flex items-center gap-2.5 rounded-lg px-3.5 py-3',
          connected ? 'bg-success-subtle' : 'bg-warning-subtle',
        )}
      >
        <span aria-hidden className={cn('size-2.5 shrink-0 rounded-full', connected ? 'bg-success' : 'bg-warning')} />
        <span className="text-sm font-semibold">
          {connected ? 'Terhubung' : 'Belum terhubung · nunggu Shortcut kirim pertama kali'}
        </span>
      </div>
    </SetupShell>
  )
}
