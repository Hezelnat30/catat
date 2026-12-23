
import { useSuspenseQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { Select } from '@/components/ui/select'
import { moneySummaryQueryOptions } from '@/features/cycle/queries'
import { useIsIos } from '@/hooks/use-install-platform'
import { TransactionFeed } from './transaction-feed'

/** Daftar transaksi per hari Jakarta. Draft hanya muncul di alur review. */
type TypeFilter = 'expense' | 'income' | null

export function TransactionsScreen({ cycleId, walletId, type }: { cycleId: string; walletId: string | null; type: TypeFilter }) {
  const { data: summary } = useSuspenseQuery(moneySummaryQueryOptions(cycleId))
  const navigate = useNavigate()
  const isIos = useIsIos()

  return (
    <div className="flex flex-col gap-4 py-6">
      <h1 className="text-2xl font-extrabold tracking-display">Transaksi</h1>
      {/* Filter: select native biar rapi berapa pun jumlah rekeningnya. Dua-duanya bisa digabung. */}
      <div className="flex gap-2">
        <Select
          aria-label="Filter jenis"
          value={type ?? ''}
          onChange={(event) => {
            const value = event.currentTarget.value
            navigate({
              to: '/transactions',
              search: (prev) => ({ ...prev, type: value === 'expense' || value === 'income' ? value : undefined }),
            })
          }}
          className="h-10 text-sm"
        >
          <option value="">Semua jenis</option>
          <option value="expense">Pengeluaran</option>
          <option value="income">Pemasukan</option>
        </Select>
        {summary.wallets.length > 1 && (
          <Select
            aria-label="Filter rekening"
            value={walletId ?? ''}
            onChange={(event) => {
              const id = event.currentTarget.value
              navigate({ to: '/transactions', search: (prev) => ({ ...prev, wallet: id || undefined }) })
            }}
            className="h-10 text-sm"
          >
            <option value="">Semua rekening</option>
            {summary.wallets.map((wallet) => (
              <option key={wallet.id} value={wallet.id}>
                {wallet.name}
              </option>
            ))}
          </Select>
        )}
      </div>

      <TransactionFeed
        filter={{ walletId, type }}
        emptyTitle="Belum ada transaksi"
        emptyText={
          isIos === false
            ? 'Tap tombol + di tengah bawah buat catat.'
            : 'Back Tap di halaman struk, atau tap tombol + buat catat manual.'
        }
      />
    </div>
  )
}
