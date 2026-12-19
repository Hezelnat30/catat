import { useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { type ReactNode, useState } from 'react'
import { EmptyState, Fab } from '@/components/common'
import { Sheet } from '@/components/ui/sheet'
import { icons } from '@/constants/icons'
import type { MoneySummary } from '@/features/transactions/types'
import {
  type BudgetStatus,
  type BudgetTotals,
  type CategorySpend,
  getBudgetStatus,
  getBudgetTotals,
  getSafeToSpendToday,
  isCategoryInDanger,
} from '@/lib/budget'
import { cn } from '@/lib/cn'
import { daysBetween, formatDayMonth } from '@/lib/date'
import { formatRupiah, formatRupiahCompact } from '@/lib/money'
import { moneySummaryQueryOptions } from '../queries'

const PaydayIcon = icons.payday
const WarningIcon = icons.warning
const WalletIcon = icons.wallet
const NextIcon = icons.next
const { safe: SafeIcon, receipt: ReceiptIcon, over: OverIcon } = icons.homeStatus

/** Beranda (PRD bagian 3.8 & 9.3): kartu sisa anggaran, slot pesan, saldo, anggaran per pos. */
export function HomeScreen({ cycleId }: { cycleId: string }) {
  const { data } = useSuspenseQuery(moneySummaryQueryOptions(cycleId))
  const { cycle, today, spend, wallets, nextNominalPayday } = data

  const totals = getBudgetTotals(spend)
  const status = getBudgetStatus(totals)
  const daysUntilPayday = Math.max(1, daysBetween(today, cycle.endsOn))
  const isEarly = nextNominalPayday !== null && cycle.endsOn < nextNominalPayday
  const budgeted = spend.filter((c) => c.budget > 0 || c.spent > 0)

  return (
    <div className="flex flex-col gap-3.5 py-6">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Siklus ini</p>
          <h1 className="text-2xl font-extrabold tracking-display">
            {formatDayMonth(cycle.startsOn)} – {formatDayMonth(cycle.endsOn)}
          </h1>
        </div>
        {isEarly && (
          <span className="mt-1 rounded-full bg-warning-subtle px-2.5 py-1 text-xs font-bold">
            Gajian maju {formatDayMonth(cycle.endsOn)}
          </span>
        )}
      </header>

      <BudgetCard totals={totals} status={status} daysUntilPayday={daysUntilPayday} />
      <StatusSlot data={data} totals={totals} status={status} daysUntilPayday={daysUntilPayday} />
      <WalletRow wallets={wallets} />

      <section aria-labelledby="home-budget" className="rounded-lg border border-border bg-surface p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="home-budget" className="text-base font-extrabold">
            Anggaran
          </h2>
          <Link to="/budget" className="text-sm font-bold text-primary">
            Lihat semua
          </Link>
        </div>
        {budgeted.length > 0 ? (
          <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
            {budgeted.map((category) => (
              <CategoryRow key={category.categoryId} category={category} />
            ))}
          </ul>
        ) : (
          <EmptyState title="Belum ada anggaran">Atur nominal tiap pos di halaman Anggaran.</EmptyState>
        )}
      </section>

      <Fab />
    </div>
  )
}

const BAR_COLOR: Record<BudgetStatus, string> = { safe: 'bg-on-brand', tight: 'bg-[#F0BE4A]', over: 'bg-[#F2A0A6]' }

/** Kartu utama: warnanya tetap; kondisi kelihatan dari bar, chip, dan angka. */
function BudgetCard({ totals, status, daysUntilPayday }: { totals: BudgetTotals; status: BudgetStatus; daysUntilPayday: number }) {
  const ratio = totals.budget > 0 ? Math.min(1, totals.spent / totals.budget) : 0
  const percent = totals.budget > 0 ? Math.round((Math.abs(totals.remaining) / totals.budget) * 100) : 0
  const payday = daysUntilPayday === 1 ? 'Besok gajian' : `${daysUntilPayday} hari lagi gajian`

  return (
    <section aria-label="Sisa anggaran" className="relative isolate overflow-hidden rounded-xl bg-primary p-5 text-on-brand">
      <span aria-hidden className="absolute -top-14 -right-10 -z-10 size-44 rounded-full border-[18px] border-on-brand/[0.07]" />
      <span aria-hidden className="absolute -top-2 right-12 -z-10 size-16 rounded-full border-[10px] border-on-brand/[0.06]" />
      <p className="text-sm font-semibold text-on-brand/80">{status === 'over' ? 'Anggaran lewat' : 'Sisa anggaran bulan ini'}</p>
      <p className="mt-1 text-4xl font-extrabold tracking-display tabular-nums">
        {totals.remaining < 0 ? `−${formatRupiah(-totals.remaining)}` : formatRupiah(totals.remaining)}
      </p>
      <div className="mt-3 flex flex-col gap-2.5">
        <div className="h-1.5 overflow-hidden rounded-full bg-on-brand/20">
          <div className={cn('h-full rounded-full', BAR_COLOR[status])} style={{ width: `${(status === 'over' ? 1 : ratio) * 100}%` }} />
        </div>
        <p className="flex justify-between text-[13px] font-semibold text-on-brand/80 tabular-nums">
          <span>Terpakai {formatRupiah(totals.spent)}</span>
          <span>dari {formatRupiah(totals.budget)}</span>
        </p>
        {status === 'safe' ? (
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-on-brand/14 px-2.5 py-1 text-xs font-bold">
            <PaydayIcon size={14} aria-hidden />
            {payday}
          </span>
        ) : (
          <span
            className={cn(
              'inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold',
              status === 'tight' ? 'bg-warning-subtle text-foreground' : 'bg-danger-subtle text-danger',
            )}
          >
            <WarningIcon size={14} aria-hidden />
            {status === 'tight' ? `Tinggal ${percent}%` : `Lewat ${percent}%`} · {payday}
          </span>
        )}
      </div>
    </section>
  )
}

type SlotProps = { data: MoneySummary; totals: BudgetTotals; status: BudgetStatus; daysUntilPayday: number }

/**
 * Slot pesan tinggi tetap: draft (abu) > pos jebol (merah) > mepet (kuning) > aman (hijau).
 * Copy sengaja santai pakai "lu" (pengecualian aturan tanpa kata ganti, keputusan owner).
 */
function StatusSlot({ data, totals, status, daysUntilPayday }: SlotProps) {
  const daily = formatRupiahCompact(getSafeToSpendToday(totals.remaining, daysUntilPayday))
  const over = data.spend.filter((c) => c.remaining < 0)

  if (data.drafts[0]) {
    const count = data.drafts.length
    return (
      <Link to="/draft/$draftId" params={{ draftId: data.drafts[0].id }} className="block">
        <SlotBody
          tone="draft"
          icon={<ReceiptIcon size={20} aria-hidden />}
          title="Ada struk masuk"
          text={`Woy, masih ada ${count} struk belum dicek.`}
          arrow
        />
      </Link>
    )
  }
  if (over[0]) {
    const amount = formatRupiahCompact(over.reduce((sum, c) => sum - c.remaining, 0))
    const name = over.length > 1 ? `${over[0].name} +${over.length - 1} pos` : over[0].name
    return (
      <Link to="/budget" className="block">
        <SlotBody tone="over" icon={<OverIcon size={20} aria-hidden />} title="Bro kira Elon Musk" text={`${name} udah jebol ${amount}.`} arrow />
      </Link>
    )
  }
  if (status === 'tight') {
    return (
      <SlotBody
        tone="tight"
        icon={<WarningIcon size={20} aria-hidden />}
        title="Lu pikir saldo lu unlimited?"
        text={`Sisa jatah ${daily} sehari sampai gajian.`}
      />
    )
  }
  return (
    <SlotBody tone="safe" icon={<SafeIcon size={20} aria-hidden />} title="Gas foya-foya tipis" text={`Jatah lu hari ini masih ${daily}.`} />
  )
}

const SLOT_TONE = {
  safe: { box: 'bg-success-subtle', icon: 'bg-success' },
  tight: { box: 'bg-warning-subtle', icon: 'bg-[#8A5A00]' },
  over: { box: 'bg-danger-subtle', icon: 'bg-danger' },
  draft: { box: 'bg-muted', icon: 'bg-muted-foreground' },
} as const

function SlotBody({
  tone,
  icon,
  title,
  text,
  arrow = false,
}: {
  tone: keyof typeof SLOT_TONE
  icon: ReactNode
  title: string
  text: string
  arrow?: boolean
}) {
  return (
    <div role="status" className={cn('flex h-[72px] items-center gap-3 rounded-lg px-3.5', SLOT_TONE[tone].box)}>
      <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-md text-on-brand', SLOT_TONE[tone].icon)}>
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-sm font-extrabold">{title}</span>
        <span className="line-clamp-2 text-[13px] leading-snug text-foreground/75">{text}</span>
      </span>
      {arrow && <NextIcon size={18} aria-hidden className="shrink-0 text-muted-foreground" />}
    </div>
  )
}

/** Satu baris total saldo; rincian per rekening di sheet (rapi berapa pun jumlah rekeningnya). */
function WalletRow({ wallets }: { wallets: MoneySummary['wallets'] }) {
  const [open, setOpen] = useState(false)
  const total = wallets.reduce((sum, w) => sum + w.balance, 0)

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-14 w-full cursor-pointer items-center gap-3 rounded-lg border border-border bg-surface px-3.5 text-left"
      >
        <WalletIcon size={20} aria-hidden className="text-primary" />
        <span className="flex-1 text-sm font-semibold text-muted-foreground">Saldo · {wallets.length} rekening</span>
        <span className={cn('text-base font-extrabold tabular-nums', total < 0 && 'text-danger')}>{formatRupiah(total)}</span>
        <NextIcon size={18} aria-hidden className="text-muted-foreground" />
      </button>
      {open && (
        <Sheet
          label="Saldo rekening"
          onClose={() => setOpen(false)}
          header={
            <div className="flex items-baseline justify-between">
              <h2 className="text-xl font-extrabold">Saldo rekening</h2>
              <span className="text-base font-extrabold tabular-nums">{formatRupiah(total)}</span>
            </div>
          }
        >
          <ul className="m-0 flex list-none flex-col rounded-[14px] border border-border bg-surface p-0">
            {wallets.map((wallet) => (
              <li key={wallet.id} className="border-b border-border last:border-b-0">
                <Link
                  to="/transactions"
                  search={{ wallet: wallet.id }}
                  className="flex min-h-15 items-center justify-between gap-3 px-4"
                >
                  <span className="text-base font-bold">{wallet.name}</span>
                  <span className="flex items-center gap-1">
                    <span className={cn('text-base font-extrabold tabular-nums', wallet.balance < 0 && 'text-danger')}>
                      {formatRupiah(wallet.balance)}
                    </span>
                    <NextIcon size={18} aria-hidden className="text-muted-foreground" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="px-1 text-sm text-muted-foreground">Tap rekening buat lihat transaksinya.</p>
        </Sheet>
      )}
    </>
  )
}

function CategoryRow({ category }: { category: CategorySpend }) {
  const danger = isCategoryInDanger(category)
  const ratio = category.budget > 0 ? Math.min(1, category.spent / category.budget) : 1
  return (
    <li className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-semibold">{category.name}</span>
        <span className={cn('tabular-nums', danger ? 'font-bold text-danger' : 'text-muted-foreground')}>
          {category.remaining < 0
            ? `lewat ${formatRupiahCompact(-category.remaining)}`
            : `sisa ${formatRupiahCompact(category.remaining)}`}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-track">
        <div className={cn('h-full rounded-full', danger ? 'bg-danger' : 'bg-primary')} style={{ width: `${ratio * 100}%` }} />
      </div>
    </li>
  )
}
