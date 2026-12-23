import { useMutation, useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { type ReactNode, useState } from 'react'
import {
  connectShortcut,
  getConnectionStatus,
  SHORTCUT_INSTALL_URL,
  type ShortcutConnection,
} from '@/features/tokens'
import { cn } from '@/lib/cn'
import { SETUP_PATHS } from '../constants'
import { advanceSetupStep } from '../server/save-setup'
import { FormError, SetupPrimaryButton, SetupShell } from './setup-shell'

function StepCard({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
      <h2 className="text-xs font-bold text-muted-foreground">
        {number} · {title}
      </h2>
      {children}
    </section>
  )
}

/**
 * Langkah 4: pasang Shortcut dari link iCloud, lalu "Hubungkan" mengirim kode ke Shortcut lewat
 * `run-shortcut`. User nggak pernah lihat atau menempel kode.
 */
export function ShortcutStep({ connection }: { connection: ShortcutConnection }) {
  const navigate = useNavigate()
  const [linked, setLinked] = useState(false)
  const status = useQuery({
    queryKey: ['setup', 'connection'],
    queryFn: () => getConnectionStatus(),
    initialData: connection.connected,
    refetchInterval: (query) => (query.state.data ? false : 4000),
    // Balik dari app Shortcuts = tab fokus lagi → langsung cek ulang.
    refetchOnWindowFocus: 'always',
  })
  const connected = status.data

  const link = useMutation({
    mutationFn: () => connectShortcut(connection.token),
    onSuccess: () => setLinked(true),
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
            Lanjut
          </SetupPrimaryButton>
        </>
      }
    >
      <StepCard number={1} title="Tambahkan ke app Shortcuts">
        {SHORTCUT_INSTALL_URL ? (
          <>
            <a
              href={SHORTCUT_INSTALL_URL}
              className="flex h-12 items-center justify-center rounded-lg bg-primary text-base font-bold text-primary-foreground"
            >
              Pasang Shortcut
            </a>
            <p className="text-sm leading-normal text-muted-foreground">
              Tap “Tambah Shortcut”, lalu balik lagi ke sini.
            </p>
          </>
        ) : (
          <p className="text-sm leading-normal text-muted-foreground">
            Link pemasangan belum tersedia. Kalau Shortcut “Catat” udah ada di iPhone, langsung ke langkah 2.
          </p>
        )}
      </StepCard>

      <StepCard number={2} title="Hubungkan ke akun ini">
        <button
          type="button"
          onClick={() => link.mutate()}
          disabled={link.isPending}
          className="flex h-12 cursor-pointer items-center justify-center rounded-lg border border-input bg-surface text-base font-bold disabled:opacity-60"
        >
          {link.isPending ? 'Menyiapkan…' : 'Hubungkan'}
        </button>
        <p className="text-sm leading-normal text-muted-foreground">
          {linked
            ? 'Kalau muncul notif “Catat terhubung”, beres. Kalau iOS nanya izin, pilih Izinkan.'
            : 'App Shortcuts bakal kebuka sebentar dan nyimpen kode koneksi. Nggak ada yang perlu disalin.'}
        </p>
        <FormError error={link.error} />
      </StepCard>

      <div
        role="status"
        className={cn('flex items-center gap-2.5 rounded-lg px-3.5 py-3', connected ? 'bg-success-subtle' : 'bg-warning-subtle')}
      >
        <span aria-hidden className={cn('size-2.5 shrink-0 rounded-full', connected ? 'bg-success' : 'bg-warning')} />
        <span className="text-sm font-semibold">
          {connected ? 'Terhubung' : 'Belum terhubung'}
        </span>
      </div>
    </SetupShell>
  )
}
