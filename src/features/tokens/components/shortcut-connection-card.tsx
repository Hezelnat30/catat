import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { cn } from '@/lib/cn'
import { rotateToken } from '../server/rotate-token'
import type { ShortcutConnection } from '../types'

const TOKEN_TEMPLATE = 'ct_xxxxxxxx-xxxxxxxx-xxxxxxxx-xxxxxxxx'

/**
 * Petunjuk "ct_97a8…3ecc" → "ct_97a8••••-••••••••-••••••••-••••3ecc": panjang & bentuk sama
 * dengan kode asli, jadi tampilan nggak berubah ukuran waktu kode disembunyikan.
 */
function maskHint(hint: string): string {
  const prefix = hint.slice(0, 7)
  const suffix = hint.slice(-4)
  return prefix + TOKEN_TEMPLATE.slice(prefix.length, -suffix.length).replace(/x/g, '•') + suffix
}

type ShortcutConnectionCardProps = { initial: ShortcutConnection }

/**
 * Satu kartu: kode + status. Kode utuh cuma tampil sampai disalin; setelah itu langsung di-mask
 * dan satu-satunya aksi adalah buat kode baru (PRD bagian 7.3).
 */
export function ShortcutConnectionCard({ initial }: ShortcutConnectionCardProps) {
  const mutation = useMutation({ mutationFn: () => rotateToken() })
  const connection = mutation.data ?? initial
  // Disimpan per token, jadi kode baru hasil "Buat kode baru" otomatis tampil lagi.
  const [copiedToken, setCopiedToken] = useState<string | null>(null)
  const revealedToken = connection.token !== copiedToken ? connection.token : null

  async function handleCopy(token: string) {
    await navigator.clipboard.writeText(token)
    setCopiedToken(token)
  }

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
          {revealedToken ?? maskHint(connection.hint)}
        </code>

        {revealedToken ? (
          <>
            <p className="text-sm text-muted-foreground">
              Cuma bisa disalin sekali. Setelah disalin, kode langsung disembunyikan.
            </p>
            <button
              type="button"
              onClick={() => handleCopy(revealedToken)}
              className="flex h-11 cursor-pointer items-center justify-center rounded-md bg-primary text-sm font-bold text-on-brand"
            >
              Salin kode
            </button>
          </>
        ) : (
          <>
            {copiedToken === connection.token && (
              <p role="status" className="text-sm font-bold text-success">
                Kode tersalin. Tempel di Shortcut “Catat”.
              </p>
            )}
            <button
              type="button"
              onClick={handleRotate}
              disabled={mutation.isPending}
              className="flex h-11 cursor-pointer items-center justify-center rounded-md border border-border text-sm font-bold disabled:opacity-60"
            >
              {mutation.isPending ? 'Membuat kode…' : 'Buat kode baru'}
            </button>
          </>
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
