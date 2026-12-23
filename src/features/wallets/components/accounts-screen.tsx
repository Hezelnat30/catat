import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { PageHeader } from '@/components/common'
import { RupiahInput } from '@/components/common/forms'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { Select } from '@/components/ui/select'
import { Sheet } from '@/components/ui/sheet'
import { showToast } from '@/components/ui/toast'
import { icons } from '@/constants/icons'
import { useMasterData } from '@/features/master-data'
import { cn } from '@/lib/cn'
import { formatRupiah, parseRupiahInput } from '@/lib/money'
import { invalidateMoneyQueries } from '@/lib/query'
import { accountsQueryOptions } from '../queries'
import { type AddWalletInput, addWallet, renameWallet, setOpeningBalance } from '../server/accounts'
import type { AccountItem } from '../types'

const AddIcon = icons.add
const NextIcon = icons.next
const ReconcileIcon = icons.reconcile

const inputClass = 'h-12 rounded-md border border-input bg-surface px-3 text-base outline-none focus-visible:border-primary'

function ErrorText({ error }: { error: Error | null }) {
  if (!error) return null
  return (
    <p role="alert" className="text-sm font-bold text-danger">
      {error.message}
    </p>
  )
}

/** Tambah rekening: bank dari master data (yang belum dipakai) atau tabungan bernama bebas. */
function AddWalletSheet({ accounts, onClose }: { accounts: AccountItem[]; onClose: () => void }) {
  const queryClient = useQueryClient()
  const banks = useMasterData('bank')
  const usedCodes = new Set(accounts.flatMap((a) => (a.bankCode && a.kind === 'regular' ? [a.bankCode] : [])))
  const available = banks.filter((b) => !usedCodes.has(b.code))
  const [kind, setKind] = useState<'regular' | 'savings'>(available.length ? 'regular' : 'savings')

  const create = useMutation({
    mutationFn: (input: AddWalletInput) => addWallet({ data: input }),
    onSuccess: async (_, input) => {
      await invalidateMoneyQueries(queryClient)
      const name = input.kind === 'savings' ? input.name : (banks.find((b) => b.code === input.bankCode)?.name ?? 'Rekening')
      showToast({ title: `${name} ditambah` })
    },
  })

  return (
    <Sheet label="Tambah rekening" onClose={onClose} header={<h2 className="text-xl font-extrabold">Tambah rekening</h2>}>
      {(close) => {
        function onSubmit(event: FormEvent<HTMLFormElement>) {
          event.preventDefault()
          const form = new FormData(event.currentTarget)
          const openingBalance = parseRupiahInput(String(form.get('balance') ?? ''))
          const input: AddWalletInput =
            kind === 'savings'
              ? { kind, name: String(form.get('name') ?? ''), openingBalance }
              : { kind, bankCode: String(form.get('bank') ?? ''), openingBalance }
          create.mutate(input, { onSuccess: close })
        }

        return (
          <form onSubmit={onSubmit} className="flex flex-col gap-3.5">
            <Segmented
              label="Jenis rekening"
              value={kind}
              onChange={setKind}
              options={[
                { value: 'regular', label: 'Bank' },
                { value: 'savings', label: 'Tabungan' },
              ]}
            />
            {kind === 'regular' ? (
              available.length ? (
                <Select name="bank" required defaultValue="" aria-label="Bank" className="h-12 w-full text-base">
                  <option value="" disabled>
                    Pilih bank
                  </option>
                  {available.map((bank) => (
                    <option key={bank.code} value={bank.code}>
                      {bank.name}
                    </option>
                  ))}
                </Select>
              ) : (
                <p className="text-sm text-muted-foreground">Semua bank yang ada udah ditambah.</p>
              )
            ) : (
              <>
                <input name="name" required maxLength={40} placeholder="Nama, mis. blu Saving" aria-label="Nama tabungan" className={inputClass} />
                <p className="text-sm text-muted-foreground">Saldonya dipisah dari uang yang bisa dipakai.</p>
              </>
            )}
            <label className="flex min-h-14 items-center justify-between gap-3 rounded-md border border-border bg-surface px-4">
              <span className="text-sm text-muted-foreground">Saldo sekarang</span>
              <span className="flex items-center gap-1.5">
                <span className="text-sm text-muted-foreground">Rp</span>
                <RupiahInput name="balance" defaultValue={0} placeholder="0" className="w-36" />
              </span>
            </label>
            <ErrorText error={create.error} />
            <Button
              type="submit"
              size="lg"
              disabled={create.isPending || (kind === 'regular' && !available.length)}
              className="h-12 text-base font-bold"
            >
              {create.isPending ? 'Menambah…' : 'Tambah rekening'}
            </Button>
          </form>
        )
      }}
    </Sheet>
  )
}

/**
 * Ubah rekening. Dua form terpisah (masing-masing satu RPC satu baris): nama khusus tabungan,
 * saldo awal khusus rekening yang belum punya aktivitas. Sisanya diarahkan ke Cocokkan saldo.
 */
function EditWalletSheet({ account, onClose }: { account: AccountItem; onClose: () => void }) {
  const queryClient = useQueryClient()
  const rename = useMutation({
    mutationFn: (name: string) => renameWallet({ data: { walletId: account.id, name } }),
    onSuccess: async () => {
      await invalidateMoneyQueries(queryClient)
      showToast({ title: 'Nama tabungan disimpan' })
    },
  })
  const opening = useMutation({
    mutationFn: (amount: number) => setOpeningBalance({ data: { walletId: account.id, amount } }),
    onSuccess: async () => {
      await invalidateMoneyQueries(queryClient)
      showToast({ title: 'Saldo awal disimpan' })
    },
  })

  function onRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    rename.mutate(String(new FormData(event.currentTarget).get('name') ?? ''))
  }

  function onOpening(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    opening.mutate(parseRupiahInput(String(new FormData(event.currentTarget).get('balance') ?? '')))
  }

  return (
    <Sheet
      label={`Ubah ${account.name}`}
      onClose={onClose}
      header={
        <div>
          <h2 className="text-xl font-extrabold">{account.name}</h2>
          <p className="text-sm text-muted-foreground">{account.kind === 'savings' ? 'Rekening tabungan' : 'Rekening'}</p>
        </div>
      }
    >
      {account.kind === 'savings' ? (
        <form onSubmit={onRename} className="flex flex-col gap-2.5">
          <label htmlFor="wallet-name" className="text-sm font-bold">
            Nama
          </label>
          <input id="wallet-name" name="name" required maxLength={40} defaultValue={account.name} className={inputClass} />
          <ErrorText error={rename.error} />
          <Button type="submit" variant="outline" disabled={rename.isPending} className="h-11 text-base font-bold">
            {rename.isPending ? 'Menyimpan…' : 'Simpan nama'}
          </Button>
        </form>
      ) : (
        <p className="text-sm text-muted-foreground">Nama rekening bank ikut daftar bank, jadi nggak bisa diubah.</p>
      )}

      {account.hasActivity ? (
        <div className="flex flex-col gap-2 rounded-md bg-muted px-4 py-3">
          <p className="text-sm">Saldo di app beda sama di bank? Cocokkan aja, selisihnya dicatat otomatis.</p>
          <Link
            to="/wallets/$walletId"
            params={{ walletId: account.id }}
            className="flex min-h-11 items-center gap-2 text-sm font-bold text-primary"
          >
            <ReconcileIcon size={20} aria-hidden />
            Cocokkan saldo
          </Link>
        </div>
      ) : (
        <form onSubmit={onOpening} className="flex flex-col gap-2.5">
          <label className="flex min-h-14 items-center justify-between gap-3 rounded-md border border-border bg-surface px-4">
            <span className="text-sm text-muted-foreground">Saldo awal</span>
            <span className="flex items-center gap-1.5">
              <span className="text-sm text-muted-foreground">Rp</span>
              <RupiahInput name="balance" defaultValue={account.openingBalance} placeholder="0" className="w-36" />
            </span>
          </label>
          <p className="text-xs text-muted-foreground">Bisa diubah selama rekening ini belum punya transaksi.</p>
          <ErrorText error={opening.error} />
          <Button type="submit" variant="outline" disabled={opening.isPending} className="h-11 text-base font-bold">
            {opening.isPending ? 'Menyimpan…' : 'Simpan saldo awal'}
          </Button>
        </form>
      )}
    </Sheet>
  )
}

function AccountRow({ account, onEdit }: { account: AccountItem; onEdit: () => void }) {
  return (
    <li className="flex min-h-15 items-center border-b border-border last:border-b-0">
      <Link
        to="/wallets/$walletId"
        params={{ walletId: account.id }}
        className="flex min-h-15 min-w-0 flex-1 items-center gap-2 pl-4"
      >
        <span className="min-w-0 flex-1 truncate text-base font-bold">{account.name}</span>
        <span className={cn('text-sm font-bold tabular-nums', account.balance < 0 && 'text-danger')}>
          {formatRupiah(account.balance)}
        </span>
        <NextIcon size={18} aria-hidden className="shrink-0 text-muted-foreground" />
      </Link>
      <button type="button" onClick={onEdit} className="min-h-11 shrink-0 cursor-pointer px-4 text-sm font-bold text-primary">
        Ubah
      </button>
    </li>
  )
}

function AccountGroup({ title, items, onEdit }: { title: string; items: AccountItem[]; onEdit: (id: string) => void }) {
  if (!items.length) return null
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-extrabold">{title}</h2>
      <ul className="m-0 flex list-none flex-col rounded-lg border border-border bg-surface p-0">
        {items.map((account) => (
          <AccountRow key={account.id} account={account} onEdit={() => onEdit(account.id)} />
        ))}
      </ul>
    </section>
  )
}

/** Pengaturan → Rekening: daftar, tambah, ubah nama tabungan, saldo awal sebelum ada aktivitas. */
export function AccountsScreen() {
  const { data: accounts } = useSuspenseQuery(accountsQueryOptions())
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  // Dicari dari data terbaru, jadi sheet ikut nama/saldo yang baru disimpan.
  const editing = accounts.find((a) => a.id === editingId) ?? null

  return (
    <div className="flex flex-col gap-4 py-6">
      <PageHeader
        title="Rekening"
        back={{ to: '/settings', label: 'Pengaturan' }}
        action={
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-full px-3 text-sm font-bold text-primary"
          >
            <AddIcon size={20} aria-hidden />
            Tambah
          </button>
        }
      />
      <AccountGroup title="Rekening" items={accounts.filter((a) => a.kind === 'regular')} onEdit={setEditingId} />
      <AccountGroup title="Tabungan" items={accounts.filter((a) => a.kind === 'savings')} onEdit={setEditingId} />
      <p className="px-1 text-sm text-muted-foreground">
        Saldo beda sama di bank? Buka rekeningnya, lalu Cocokkan saldo.
      </p>
      {adding && <AddWalletSheet accounts={accounts} onClose={() => setAdding(false)} />}
      {editing && <EditWalletSheet key={editing.id} account={editing} onClose={() => setEditingId(null)} />}
    </div>
  )
}
