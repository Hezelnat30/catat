import { useMutation } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { RupiahInput } from '@/components/forms'
import { icons } from '@/constants/icons'
import { cn } from '@/lib/cn'
import { getCycleForDate } from '@/lib/cycle'
import { formatDayMonth } from '@/lib/date'
import { parseRupiahInput } from '@/lib/money'
import { BUDGET_TEMPLATE, SETUP_PATHS } from '../constants'
import { saveSetupBudgets } from '../server/save-setup'
import type { SetupBudgetItem, SetupState } from '../types'
import { FormError, SetupPrimaryButton, SetupShell } from './setup-shell'

const RemoveIcon = icons.close

type Row = SetupBudgetItem & { key: string; isNew: boolean }

let rowCounter = 0
function newKey() {
  rowCounter += 1
  return `row-${rowCounter}`
}

function templateRows(state: SetupState): Row[] {
  const walletId = (name: string) => state.wallets.find((w) => w.name === name)?.id ?? null
  return BUDGET_TEMPLATE.map((item) => ({
    key: newKey(),
    isNew: false,
    name: item.name,
    kind: item.kind,
    amount: item.amount,
    walletId: walletId(item.wallet),
    isSystem: item.isSystem ?? false,
  }))
}

/** "Makan<TAB>900.000" per baris (copy 2 kolom dari Google Sheets/Excel) → baris pos. */
function parseSheet(text: string, fallbackWalletId: string | null, system: Row | undefined): Row[] {
  const rows: Row[] = text
    .split(/\r?\n/)
    .map((line) => line.split(/\t|;|\s{2,}/).map((cell) => cell.trim()))
    .filter(([name]) => name)
    .filter(([name]) => name!.toLowerCase() !== system?.name.toLowerCase())
    .map(([name, amount]) => ({
      key: newKey(),
      isNew: true,
      name: name!,
      kind: 'flexible',
      amount: parseRupiahInput(amount ?? ''),
      walletId: fallbackWalletId,
      isSystem: false,
    }))
  return system ? [...rows, system] : rows
}

/** Langkah 3: pos anggaran + nominal siklus pertama. Simpan = buat siklus pertama (RPC). */
export function BudgetStep({ state }: { state: SetupState }) {
  const navigate = useNavigate()
  const [rows, setRows] = useState<Row[]>(() =>
    state.budgets.length
      ? state.budgets.map((b) => ({ ...b, key: newKey(), isNew: false }))
      : templateRows(state),
  )
  const [pasteOpen, setPasteOpen] = useState(false)
  const mutation = useMutation({
    mutationFn: (data: SetupBudgetItem[]) => saveSetupBudgets({ data }),
    onSuccess: () => navigate({ to: SETUP_PATHS.shortcut }),
  })

  const cycle = state.payday.day ? getCycleForDate({ day: state.payday.day, rule: state.payday.rule }, state.today) : null
  const fallbackWalletId = state.wallets.find((w) => w.name === 'BCA')?.id ?? null

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    mutation.mutate(
      rows.map((row) => ({
        name: row.isNew ? String(form.get(`name:${row.key}`) ?? '') : row.name,
        kind: row.isNew ? (form.get(`kind:${row.key}`) === 'fixed' ? 'fixed' : 'flexible') : row.kind,
        amount: parseRupiahInput(String(form.get(`amount:${row.key}`) ?? '')),
        walletId: row.walletId,
        isSystem: row.isSystem,
      })),
    )
  }

  function handlePaste(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = String(new FormData(event.currentTarget).get('sheet') ?? '')
    const parsed = parseSheet(text, fallbackWalletId, rows.find((r) => r.isSystem))
    if (parsed.some((r) => !r.isSystem)) {
      setRows(parsed)
      setPasteOpen(false)
    }
  }

  return (
    <>
      <form id="budget-form" onSubmit={handleSubmit} className="contents">
        <SetupShell
          step="anggaran"
          title="Pos anggaran"
          description={
            cycle ? (
              <>
                Siklus pertama:{' '}
                <strong className="text-foreground">
                  {formatDayMonth(cycle.nominalPayday)} – {formatDayMonth(cycle.nextNominalPayday)}
                </strong>{' '}
                (gajian terakhir sampai gajian berikutnya).
              </>
            ) : undefined
          }
          footer={
            <>
              <FormError error={mutation.error} />
              <SetupPrimaryButton type="submit" form="budget-form" pending={mutation.isPending}>
                Lanjut pasang Shortcut
              </SetupPrimaryButton>
            </>
          }
        >
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setRows(templateRows(state))
                setPasteOpen(false)
              }}
              className="flex h-16 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border border-input bg-surface text-sm font-bold"
            >
              Mulai dari template
              <span className="text-xs font-medium text-muted-foreground">tinggal ubah angka</span>
            </button>
            <button
              type="button"
              aria-expanded={pasteOpen}
              onClick={() => setPasteOpen((open) => !open)}
              className={cn(
                'flex h-16 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg bg-surface text-sm font-bold',
                pasteOpen ? 'border-2 border-primary' : 'border border-input',
              )}
            >
              Tempel dari sheet
              <span className="text-xs font-medium text-muted-foreground">copy kolom pos + nominal</span>
            </button>
          </div>

          {pasteOpen && (
            <div className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3">
              <label htmlFor="sheet" className="text-sm text-muted-foreground">
                Copy 2 kolom (nama pos, nominal) dari Google Sheets lalu tempel di sini. Daftar di bawah bakal diganti.
              </label>
              <textarea
                id="sheet"
                name="sheet"
                form="paste-form"
                rows={5}
                placeholder={'Makan\t900.000\nTransport\t400.000'}
                className="rounded-md border border-input bg-background p-3 font-mono text-sm outline-none focus-visible:border-primary"
              />
              <button
                type="submit"
                form="paste-form"
                className="flex h-11 cursor-pointer items-center justify-center rounded-md border border-input text-sm font-bold"
              >
                Pakai daftar ini
              </button>
            </div>
          )}

          <ul className="m-0 flex list-none flex-col rounded-xl border border-border bg-surface p-0">
            {rows.map((row) => (
              <li key={row.key} className="flex min-h-13 items-center gap-2 border-b border-border px-4 py-1.5 last:border-b-0">
                {row.isNew ? (
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <input
                      name={`name:${row.key}`}
                      defaultValue={row.name}
                      required
                      aria-label="Nama pos"
                      placeholder="Nama pos"
                      className="h-9 min-w-0 rounded-md border border-input bg-background px-2 text-sm font-semibold outline-none focus-visible:border-primary"
                    />
                    <select
                      name={`kind:${row.key}`}
                      defaultValue={row.kind}
                      aria-label="Jenis pos"
                      className="h-8 w-fit rounded-md border border-input bg-background px-2 text-xs font-semibold"
                    >
                      <option value="flexible">Fleksibel</option>
                      <option value="fixed">Tetap</option>
                    </select>
                  </div>
                ) : (
                  <span className="flex min-w-0 flex-1 items-center gap-1.5 text-sm font-semibold">
                    <span className="truncate">{row.name}</span>
                    {row.kind === 'fixed' && <span className="text-xs font-semibold text-muted-foreground">TETAP</span>}
                    {row.isSystem && <span className="text-xs font-medium text-muted-foreground">· fee transfer masuk sini</span>}
                  </span>
                )}
                <RupiahInput
                  name={`amount:${row.key}`}
                  defaultValue={row.amount}
                  aria-label={`Nominal ${row.name || 'pos baru'}`}
                  placeholder="0"
                  className="h-9 w-28 border-0 bg-transparent px-0"
                />
                {!row.isSystem && (
                  <button
                    type="button"
                    aria-label={`Hapus ${row.name || 'pos baru'}`}
                    onClick={() => setRows((current) => current.filter((r) => r.key !== row.key))}
                    className="-mr-2 flex size-11 shrink-0 cursor-pointer items-center justify-center text-muted-foreground"
                  >
                    <RemoveIcon size={18} aria-hidden />
                  </button>
                )}
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() =>
              setRows((current) => {
                const system = current.filter((r) => r.isSystem)
                const others = current.filter((r) => !r.isSystem)
                const added: Row = { key: newKey(), isNew: true, name: '', kind: 'flexible', amount: 0, walletId: fallbackWalletId, isSystem: false }
                return [...others, added, ...system]
              })
            }
            className="flex min-h-11 w-fit cursor-pointer items-center text-sm font-bold"
          >
            + Tambah pos
          </button>
          <p className="text-xs leading-normal text-muted-foreground">
            “Lainnya” nampung fee transfer dan pengeluaran kecil lain, jadi nggak bisa dihapus. Nominal bisa diubah tiap siklus di Anggaran.
          </p>
        </SetupShell>
      </form>
      <form id="paste-form" onSubmit={handlePaste} hidden />
    </>
  )
}
