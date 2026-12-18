import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { TOKEN_LABEL_MAX_LENGTH } from '@/constants/app'
import { queryKeys } from '@/constants/query-keys'
import { formatJakartaDateTime } from '@/lib/date'
import { connectTokensQueryOptions } from '../queries'
import { createToken } from '../server/create-token'
import { revokeToken } from '../server/revoke-token'
import type { ConnectToken, CreatedConnectToken } from '../types'

const primaryButton =
  'flex h-11 cursor-pointer items-center justify-center rounded-md bg-primary px-4 text-sm font-bold text-on-brand disabled:opacity-60'

function NewTokenNotice({ created }: { created: CreatedConnectToken }) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    await navigator.clipboard.writeText(created.token)
    setCopied(true)
  }

  return (
    <div role="status" className="flex flex-col gap-3 rounded-lg border border-primary bg-surface p-4">
      <p className="text-sm font-bold">Kode koneksi buat “{created.label}”</p>
      <code className="rounded-md bg-background px-3 py-2 font-mono text-sm break-all">
        {created.token}
      </code>
      <p className="text-sm text-muted-foreground">
        Cuma ditampilkan sekali. Salin sekarang, lalu tempel waktu pasang Shortcut.
      </p>
      <button type="button" onClick={handleCopy} className={primaryButton}>
        {copied ? 'Tersalin' : 'Salin kode'}
      </button>
    </div>
  )
}

function CreateTokenForm({ onCreated }: { onCreated: (created: CreatedConnectToken) => void }) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (label: string) => createToken({ data: { label } }),
    onSuccess: async (created) => {
      onCreated(created)
      await queryClient.invalidateQueries({ queryKey: queryKeys.connectTokens })
    },
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const label = new FormData(event.currentTarget).get('label')
    if (typeof label === 'string' && label.trim()) mutation.mutate(label.trim())
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <Label htmlFor="token-label">Nama perangkat</Label>
      <Input
        id="token-label"
        name="label"
        required
        maxLength={TOKEN_LABEL_MAX_LENGTH}
        placeholder="iPhone Justine"
        autoComplete="off"
      />
      {mutation.isError && (
        <p role="alert" className="text-sm font-bold text-danger">
          Gagal bikin kode. Coba lagi.
        </p>
      )}
      <button type="submit" disabled={mutation.isPending} className={primaryButton}>
        {mutation.isPending ? 'Membuat…' : 'Buat kode koneksi'}
      </button>
    </form>
  )
}

function TokenRow({ token }: { token: ConnectToken }) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => revokeToken({ data: { id: token.id } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.connectTokens }),
  })
  const revoked = token.revokedAt !== null

  return (
    <li className="flex items-center gap-3 px-3 py-3">
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-bold">{token.label}</span>
        <span className="text-sm text-muted-foreground">
          {revoked
            ? 'Dicabut'
            : token.lastUsedAt
              ? `Terakhir dipakai ${formatJakartaDateTime(token.lastUsedAt)}`
              : 'Belum pernah dipakai'}
        </span>
      </div>
      {!revoked && (
        <button
          type="button"
          onClick={() => mutation.mutate()}
          disabled={mutation.isPending}
          className="min-h-11 cursor-pointer rounded-md px-3 text-sm font-bold text-danger disabled:opacity-60"
        >
          {mutation.isPending ? 'Mencabut…' : 'Cabut'}
        </button>
      )}
    </li>
  )
}

/** Pengaturan → Shortcut: daftar token, cabut, buat token baru (PRD bagian 9.3). */
export function ShortcutTokensPanel() {
  const { data: tokens } = useSuspenseQuery(connectTokensQueryOptions())
  // Token asli cuma ada di memori halaman ini, sekali setelah dibuat.
  const [created, setCreated] = useState<CreatedConnectToken | null>(null)

  return (
    <div className="flex flex-col gap-4">
      {created ? (
        <NewTokenNotice created={created} />
      ) : (
        <CreateTokenForm onCreated={setCreated} />
      )}

      <section aria-label="Kode koneksi" className="rounded-lg border border-border bg-surface">
        {tokens.length === 0 ? (
          <p className="px-3 py-4 text-sm text-muted-foreground">Belum ada kode koneksi.</p>
        ) : (
          <ul className="divide-y divide-border">
            {tokens.map((token) => (
              <TokenRow key={token.id} token={token} />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
