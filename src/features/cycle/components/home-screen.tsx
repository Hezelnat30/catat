
import { useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { type ReactNode, useState } from 'react'
import { Sheet } from '@/components/ui/sheet'
import { icons } from '@/constants/icons'
import { EnableRemindersCard } from '@/features/notifications'
import type { MoneySummary } from '@/features/transactions/types'
import { useAmountHidden, useMoneyFormatter } from '@/hooks/use-amount-hidden'
import {
    type BudgetStatus,
    type BudgetTotals,
    getBudgetStatus,
    getBudgetTotals,
    isSpendingCategory,
} from '@/lib/budget'
import { cn } from '@/lib/cn'
import { daysBetween, formatDayMonth } from '@/lib/date'
import { formatRupiahCompact } from '@/lib/money'
import { moneySummaryQueryOptions } from '../queries'
import { SpendingChart } from './spending-chart'

const PaydayIcon = icons.payday
const WarningIcon = icons.warning
const WalletIcon = icons.wallet
const SavingsIcon = icons.savings
const NextIcon = icons.next
const { safe: SafeIcon, receipt: ReceiptIcon, over: OverIcon } = icons.homeStatus

/** Beranda (PRD bagian 3.8 & 9.3): kartu sisa anggaran, slot pesan, saldo, anggaran per pos. */
export function HomeScreen({ cycleId }: { cycleId: string }) {
  const { data } = useSuspenseQuery(moneySummaryQueryOptions(cycleId))
  const { cycle, today, spend, wallets, nextNominalPayday } = data

  // Pos tabungan bukan pengeluaran: nggak ikut status & sisa Beranda.
  const totals = getBudgetTotals(spend.filter(isSpendingCategory))
  const status = getBudgetStatus(totals)
  const daysUntilPayday = Math.max(1, daysBetween(today, cycle.endsOn))
  const isEarly = nextNominalPayday !== null && cycle.endsOn < nextNominalPayday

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
      <EnableRemindersCard />
      <WalletRow wallets={wallets} />

      <section aria-labelledby="home-spending" className="rounded-lg border border-border bg-surface p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="home-spending" className="text-base font-extrabold">
            Pengeluaran harian
          </h2>
          <Link to="/transactions" search={{ type: 'expense' }} className="text-sm font-bold text-primary">
            Lihat transaksi
          </Link>
        </div>
        <SpendingChart days={data.dailySpend} today={today} />
      </section>

    </div>
  )
}

const BAR_COLOR: Record<BudgetStatus, string> = { safe: 'bg-on-brand', tight: 'bg-[#F0BE4A]', over: 'bg-[#F2A0A6]' }

/** Kartu utama: warnanya tetap; kondisi kelihatan dari bar, chip, dan angka. */
function BudgetCard({ totals, status, daysUntilPayday }: { totals: BudgetTotals; status: BudgetStatus; daysUntilPayday: number }) {
  const [hidden, toggleHidden] = useAmountHidden()
  const money = useMoneyFormatter()
  const ToggleIcon = hidden ? icons.show : icons.hide
  const ratio = totals.budget > 0 ? Math.min(1, totals.spent / totals.budget) : 0
  const percent = totals.budget > 0 ? Math.round((Math.abs(totals.remaining) / totals.budget) * 100) : 0
  const payday = daysUntilPayday === 1 ? 'Besok gajian' : `${daysUntilPayday} hari lagi gajian`

  return (
    <section aria-label="Sisa anggaran" className="relative isolate overflow-hidden rounded-xl bg-primary p-5 text-on-brand">
      <span aria-hidden className="absolute -top-14 -right-10 -z-10 size-44 rounded-full border-18 border-on-brand/7" />
      <span aria-hidden className="absolute -top-2 right-12 -z-10 size-16 rounded-full border-10 border-on-brand/6" />
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-on-brand/80">{totals.remaining < 0 ? 'Anggaran lewat' : 'Sisa anggaran bulan ini'}</p>
        {/* Margin negatif: area tap tetap 44px tanpa meninggikan baris label. */}
        <button
          type="button"
          onClick={toggleHidden}
          aria-label={hidden ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
          className="-my-3 -mr-2.5 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-on-brand/80"
        >
          <ToggleIcon size={22} aria-hidden />
        </button>
      </div>
      <p className="mt-1 text-4xl font-extrabold tracking-display tabular-nums">
        {hidden && <span className="sr-only">Nominal disembunyikan</span>}
        <span aria-hidden={hidden}>{totals.remaining < 0 ? `−${money(-totals.remaining)}` : money(totals.remaining)}</span>
      </p>
      <div className="mt-3 flex flex-col gap-2.5">
        <div className="h-1.5 overflow-hidden rounded-full bg-on-brand/20">
          <div className={cn('h-full rounded-full', BAR_COLOR[status])} style={{ width: `${(status === 'over' ? 1 : ratio) * 100}%` }} />
        </div>
        <p className="flex justify-between text-[13px] font-semibold text-on-brand/80 tabular-nums">
          <span>Terpakai {money(totals.spent)}</span>
          <span>dari {money(totals.budget)}</span>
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
            {status === 'tight' ? `Tinggal ${percent}%` : totals.remaining === 0 ? 'Habis' : `Lewat ${percent}%`} · {payday}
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
  const [hidden] = useAmountHidden()
  const percentLeft =totals.budget > 0 ? Math.max(0, Math.round((totals.remaining / totals.budget) * 100)) : 0
  const over = data.spend.filter((c) => isSpendingCategory(c) && c.remaining < 0)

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
        <SlotBody
          tone="over"
          icon={<OverIcon size={20} aria-hidden />}
          title="Bro kira Elon Musk"
          text={hidden ? `${name} udah jebol.` : `${name} udah jebol ${amount}.`}
          arrow
        />
      </Link>
    )
  }
  if (status === 'over') {
    // Total habis/minus tapi nggak ada satu pos pun yang minus (mis. pas Rp0).
    return (
      <Link to="/budget" className="block">
        <SlotBody tone="over" icon={<OverIcon size={20} aria-hidden />} title="Bro kira Elon Musk" text="Anggaran bulan ini udah habis." arrow />
      </Link>
    )
  }
  if (status === 'tight') {
    return (
      <SlotBody
        tone="tight"
        icon={<WarningIcon size={20} aria-hidden />}
        title="Lu pikir saldo lu unlimited?"
        text={`Anggaran tinggal ${percentLeft}% lagi, gajian masih ${daysUntilPayday} hari.`}
      />
    )
  }
  return (
    <SlotBody tone="safe" icon={<SafeIcon size={20} aria-hidden />} title="Gas foya-foya tipis" text="Anggaran lu masih aman sampai gajian." />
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
    <div role="status" className={cn('flex h-18 items-center gap-3 rounded-lg px-3.5', SLOT_TONE[tone].box)}>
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

type Wallets = MoneySummary['wallets']

/**
 * Saldo dipisah: rekening biasa (bisa dipakai) dan tabungan, dua baris dalam satu kartu.
 * Rincian per rekening di sheet, dikelompokkan per jenis.
 */
function WalletRow({ wallets }: { wallets: Wallets }) {
  const [open, setOpen] = useState(false)
  const money = useMoneyFormatter()
  const regular = wallets.filter((w) => w.kind !== 'savings')
  const savings = wallets.filter((w) => w.kind === 'savings')
  const sum = (list: Wallets) => list.reduce((total, w) => total + w.balance, 0)

  return (
    <>
      <button
        type="button"
        aria-label={savings.length > 0 ? 'Lihat saldo rekening dan tabungan' : 'Lihat saldo rekening'}
        onClick={() => setOpen(true)}
        className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-border bg-surface px-3.5 text-left"
      >
        <span className="flex min-w-0 flex-col divide-y divide-border">
          <span className="flex h-14 items-center gap-3">
            <WalletIcon size={20} aria-hidden className="shrink-0 text-primary" />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-muted-foreground">Saldo · {regular.length} rekening</span>
            <span className={cn('shrink-0 text-base font-extrabold tabular-nums', sum(regular) < 0 && 'text-danger')}>{money(sum(regular))}</span>
          </span>
          {savings.length > 0 && (
            <span className="flex h-13 items-center gap-3">
              <SavingsIcon size={20} aria-hidden className="shrink-0 text-success" />
              <span className="flex-1 text-sm font-semibold text-muted-foreground">Tabungan</span>
              <span className="shrink-0 text-base font-extrabold tabular-nums">{money(sum(savings))}</span>
            </span>
          )}
        </span>
        <NextIcon size={18} aria-hidden className="text-muted-foreground" />
      </button>
      {open && (
        <Sheet label="Rekening" onClose={() => setOpen(false)} header={<h2 className="text-xl font-extrabold">Rekening</h2>}>
          <WalletGroup title="Bisa dipakai" wallets={regular} total={sum(regular)} />
          {savings.length > 0 && <WalletGroup title="Tabungan" wallets={savings} total={sum(savings)} />}
          <p className="px-1 text-sm text-muted-foreground tabular-nums">Total semua rekening {money(sum(wallets))}</p>
        </Sheet>
      )}
    </>
  )
}

function WalletGroup({ title, wallets, total }: { title: string; wallets: Wallets; total: number }) {
  const money = useMoneyFormatter()
  return (
    <section className="flex flex-col gap-2">
      <h3 className="flex justify-between px-1 text-xs font-bold tracking-wide text-muted-foreground uppercase">
        <span>{title}</span>
        <span className="tabular-nums">{money(total)}</span>
      </h3>
      <ul className="m-0 flex list-none flex-col rounded-[14px] border border-border bg-surface p-0">
        {wallets.map((wallet) => (
          <li key={wallet.id} className="border-b border-border last:border-b-0">
            <Link to="/wallets/$walletId" params={{ walletId: wallet.id }} className="flex min-h-15 items-center justify-between gap-3 px-4">
              <span className="text-base font-bold">{wallet.name}</span>
              <span className="flex items-center gap-1">
                <span className={cn('text-base font-extrabold tabular-nums', wallet.balance < 0 && 'text-danger')}>
                  {money(wallet.balance)}
                </span>
                <NextIcon size={18} aria-hidden className="text-muted-foreground" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
