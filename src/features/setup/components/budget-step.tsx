import { useMutation } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { type FocusEvent, type FormEvent, useState } from 'react'
import { RupiahInput } from '@/components/common/forms'
import { Select } from '@/components/ui/select'
import { icons } from '@/constants/icons'
import { useIsIos } from '@/hooks/use-install-platform'
import type { CategoryKind } from '@/lib/budget'
import { cn } from '@/lib/cn'
import { getCycleForDate } from '@/lib/cycle'
import { formatDayMonth } from '@/lib/date'
import { formatRupiah, parseRupiahInput } from '@/lib/money'
import { BUDGET_TEMPLATE, SETUP_PATHS } from '../constants'
import { completeSetup, saveSetupBudgets } from '../server/save-setup'
import type { SetupBudgetItem, SetupState } from '../types'
import { FormError, SetupPrimaryButton, SetupShell } from './setup-shell'
import { useEnterApp } from './use-enter-app'

const RemoveIcon = icons.close

type Row = SetupBudgetItem & { key: string; isNew: boolean; isEditing: boolean }

let rowCounter = 0
function newKey() {
  rowCounter += 1
  return `row-${rowCounter}`
}

function templateRows(state: SetupState): Row[] {
  // Rekening default pos dari template; kalau user nggak punya rekening itu, pakai rekening pertama.
  const walletId = (bankCode: string) => (state.wallets.find((w) => w.bankCode === bankCode) ?? state.wallets[0])?.id ?? null
  return BUDGET_TEMPLATE.map((item) => ({
    key: newKey(),
    isNew: false,
    isEditing: false,
    name: item.name,
    kind: item.kind,
    amount: item.amount,
    walletId: walletId(item.bankCode),
    isSystem: false,
  }))
}

/** "Makan<TAB>900.000" per baris (copy 2 kolom dari Google Sheets/Excel) → baris pos. */
function parseSheet(text: string, fallbackWalletId: string | null): Row[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.split(/\t|;|\s{2,}/).map((cell) => cell.trim()))
    .filter(([name]) => name)
    .map(([name, amount]) => ({
      key: newKey(),
      isNew: true,
      isEditing: false,
      name: name!,
      kind: 'flexible',
      amount: parseRupiahInput(amount ?? ''),
      walletId: fallbackWalletId,
      isSystem: false,
    }))
}

function toKind(value: FormDataEntryValue | null): CategoryKind {
  return value === 'fixed' || value === 'saving' ? value : 'flexible'
}

/** Langkah 3: pos anggaran + nominal siklus pertama. Simpan = buat siklus pertama (RPC). */
export function BudgetStep({ state }: { state: SetupState }) {
  const navigate = useNavigate()
  const [rows, setRows] = useState<Row[]>(() =>
    state.budgets.length
      ? state.budgets.map((b) => ({ ...b, key: newKey(), isNew: false, isEditing: false }))
      : templateRows(state),
  )
  const [pasteOpen, setPasteOpen] = useState(false)
  const enterApp = useEnterApp()
  // Selain iPhone nggak ada Shortcut/Back Tap: setup selesai di sini, nyatet manual.
  const manual = useIsIos() === false
  const mutation = useMutation({
    mutationFn: async (data: SetupBudgetItem[]) => {
      await saveSetupBudgets({ data })
      // Kalau langkah ini gagal, setup_step sudah 'shortcut' dan layar itu menawarkan selesai lagi.
      if (manual) await completeSetup({ data: null })
    },
    onSuccess: () => (manual ? enterApp() : navigate({ to: SETUP_PATHS.shortcut })),
  })

  const cycle = state.payday.day ? getCycleForDate({ day: state.payday.day, rule: state.payday.rule }, state.today) : null
  const fallbackWalletId = state.wallets[0]?.id ?? null

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    mutation.mutate(
      rows.map((row) => ({
        name: row.isEditing ? String(form.get(`name:${row.key}`) ?? '').trim() : row.name,
        kind: row.isEditing ? toKind(form.get(`kind:${row.key}`)) : row.kind,
        amount: row.isNew && !row.isEditing ? row.amount : parseRupiahInput(String(form.get(`amount:${row.key}`) ?? '')),
        walletId: row.walletId,
        isSystem: row.isSystem,
      })),
    )
  }

  function handlePaste(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = String(new FormData(event.currentTarget).get('sheet') ?? '')
    const parsed = parseSheet(text, fallbackWalletId)
    if (parsed.length) {
      setRows(parsed)
      setPasteOpen(false)
    }
  }

  function handleRowBlur(event: FocusEvent<HTMLLIElement>, row: Row) {
    if (!row.isEditing) return
    const rowElement = event.currentTarget

    // Tunda sampai fokus pindah selesai; perpindahan antar field di row yang sama bukan selesai edit.
    window.setTimeout(() => {
      if (rowElement.contains(document.activeElement)) return
      const form = rowElement.closest('form')
      if (!form) return
      const values = new FormData(form)
      const name = String(values.get(`name:${row.key}`) ?? '').trim()
      if (!name) return

      setRows((current) =>
        current.map((item) =>
          item.key === row.key
            ? {
                ...item,
                name,
                kind: toKind(values.get(`kind:${row.key}`)),
                amount: parseRupiahInput(String(values.get(`amount:${row.key}`) ?? '')),
                isEditing: false,
              }
            : item,
        ),
      )
    }, 0)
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
                {manual ? 'Selesai, mulai nyatet' : 'Lanjut pasang Shortcut'}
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
              <li
                key={row.key}
                onBlur={(event) => handleRowBlur(event, row)}
                className="flex min-h-13 items-center gap-2 border-b border-border px-4 py-1.5 last:border-b-0"
              >
                {row.isEditing ? (
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <input
                      name={`name:${row.key}`}
                      defaultValue={row.name}
                      required
                      aria-label="Nama pos"
                      placeholder="Nama pos"
                      className="h-9 min-w-0 rounded-md border border-input bg-background px-2 text-sm font-semibold outline-none focus-visible:border-primary"
                    />
                    <Select name={`kind:${row.key}`} defaultValue={row.kind} aria-label="Jenis pos">
                      <option value="fixed">Utama</option>
                      <option value="flexible">Sekunder</option>
                      <option value="saving">Tabungan</option>
                    </Select>
                  </div>
                ) : (
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{row.name}</span>
                )}
                {row.isEditing || !row.isNew ? (
                  <RupiahInput
                    name={`amount:${row.key}`}
                    defaultValue={row.amount}
                    aria-label={`Nominal ${row.name || 'pos baru'}`}
                    placeholder="0"
                    className="h-9 w-28 border-0 bg-transparent px-0"
                  />
                ) : (
                  <span className="w-28 text-right text-base font-bold tabular-nums">{formatRupiah(row.amount)}</span>
                )}
                <button
                    type="button"
                    aria-label={`Hapus ${row.name || 'pos baru'}`}
                    onClick={() => setRows((current) => current.filter((r) => r.key !== row.key))}
                    className="-mr-2 flex size-11 shrink-0 cursor-pointer items-center justify-center text-muted-foreground"
                  >
                    <RemoveIcon size={18} aria-hidden />
                  </button>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() =>
              setRows((current) => [
                ...current,
                { key: newKey(), isNew: true, isEditing: true, name: '', kind: 'flexible', amount: 0, walletId: fallbackWalletId, isSystem: false },
              ])
            }
            className="flex min-h-11 w-fit cursor-pointer items-center text-sm font-bold"
          >
            + Tambah pos
          </button>
          <p className="text-xs leading-normal text-muted-foreground">
            Biaya admin bank, kalau ada, bisa dibikinin pos sendiri. Nominal bisa diubah tiap siklus di Anggaran.
          </p>
        </SetupShell>
      </form>
      <form id="paste-form" onSubmit={handlePaste} hidden />
    </>
  )
}
