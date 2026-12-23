import { useSuspenseQuery } from '@tanstack/react-query'
import { EmptyState, PageHeader } from '@/components/common'
import { formatJakartaDayMonth } from '@/lib/date'
import { merchantRulesQueryOptions } from '../queries'

/** Pengaturan → Ingatan merchant (baca saja): merchant yang pos & rekeningnya udah diingat. */
export function MerchantRulesScreen() {
  const { data: rules } = useSuspenseQuery(merchantRulesQueryOptions())

  return (
    <div className="flex flex-col gap-4 py-6">
      <PageHeader title="Ingatan merchant" back={{ to: '/settings', label: 'Pengaturan' }} />
      <p className="px-1 text-sm text-muted-foreground">
        Tiap kamu simpan draft, pos dan rekeningnya diingat buat merchant itu. Struk berikutnya langsung terisi.
      </p>
      {rules.length === 0 ? (
        <EmptyState title="Belum ada yang diingat">Simpan draft dari struk dulu, nanti muncul di sini.</EmptyState>
      ) : (
        <ul className="m-0 flex list-none flex-col rounded-lg border border-border bg-surface p-0">
          {rules.map((rule) => (
            <li key={rule.id} className="flex min-h-15 flex-col justify-center gap-0.5 border-b border-border px-4 py-2.5 last:border-b-0">
              <span className="truncate text-base font-bold">{rule.displayName}</span>
              <span className="truncate text-sm text-muted-foreground">
                {rule.categoryName} · {rule.walletName} · {rule.confirmCount}× · terakhir {formatJakartaDayMonth(rule.lastConfirmedAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
