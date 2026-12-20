import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useBlocker, useNavigate } from '@tanstack/react-router'
import { type FormEvent, useRef, useState } from 'react'
import { RupiahInput } from '@/components/common/forms'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { showToast } from '@/components/ui/toast'
import { icons } from '@/constants/icons'
import type { CategoryKind } from '@/lib/budget'
import { cn } from '@/lib/cn'
import { formatRupiah, parseRupiahInput } from '@/lib/money'
import { invalidateMoneyQueries } from '@/lib/query'
import { saveNextPlan } from '../server/mutations'
import type { BudgetData } from '../types'
import { GROUPS, Group, SalarySplit } from './budget-parts'

const CloseIcon = icons.close

type NewPos = { key: string; name: string; kind: CategoryKind; amount: number }

let keySeq = 0
const newKey = () => `new-${++keySeq}`

/**
 * Rencana siklus depan: satu form, nilai awal = rencana tersimpan atau anggaran siklus ini.
 * Bar Simpan melayang di atas bottom nav, cuma muncul kalau ada perubahan. Keluar dengan
 * perubahan belum disimpan = konfirmasi.
 */
export function PlanForm({ data, salary }: { data: BudgetData; salary: number | null }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const initial = Object.fromEntries(data.planBase.map((p) => [p.categoryId, data.plan[p.categoryId] ?? p.current]))
  const [values, setValues] = useState<Record<string, number>>(initial)
  const [newPos, setNewPos] = useState<NewPos[]>([])
  // Ref, bukan state: navigate setelah simpan jalan sebelum re-render, blocker harus langsung tahu.
  const saved = useRef(false)

  const changed = data.planBase.filter((p) => values[p.categoryId] !== initial[p.categoryId]).length
  const added = newPos.filter((p) => p.name.trim()).length
  const dirty = changed > 0 || newPos.length > 0

  useBlocker({
    shouldBlockFn: () => dirty && !saved.current && !window.confirm('Rencana belum disimpan. Buang perubahan?'),
    enableBeforeUnload: () => dirty && !saved.current,
  })

  const save = useMutation({
    mutationFn: () =>
      saveNextPlan({
        data: {
          items: data.planBase.map((p) => ({ categoryId: p.categoryId, amount: values[p.categoryId] ?? 0 })),
          newPos: newPos.filter((p) => p.name.trim()).map(({ name, kind, amount }) => ({ name, kind, amount })),
        },
      }),
    onSuccess: async () => {
      saved.current = true
      await invalidateMoneyQueries(queryClient)
      showToast({ title: 'Rencana tersimpan', description: 'Dipakai otomatis pas gajian.' })
      navigate({ to: '/budget' })
    },
  })

  function onInput(event: FormEvent<HTMLFormElement>) {
    const target = event.target as HTMLInputElement
    if (target.name?.startsWith('plan:')) {
      const id = target.name.slice(5)
      setValues((prev) => ({ ...prev, [id]: parseRupiahInput(target.value) }))
    }
  }

  function updateNew(key: string, patch: Partial<NewPos>) {
    setNewPos((prev) => prev.map((p) => (p.key === key ? { ...p, ...patch } : p)))
  }

  const totals: Record<CategoryKind, number> = { fixed: 0, flexible: 0, saving: 0 }
  for (const p of data.planBase) totals[p.kind] += values[p.categoryId] ?? 0
  for (const p of newPos) totals[p.kind] += p.amount
  const total = totals.fixed + totals.flexible + totals.saving

  return (
    <form onInput={onInput} onSubmit={(event) => event.preventDefault()} className="flex flex-col gap-3.5">
      <SalarySplit salary={salary} totals={totals} />

      {GROUPS.map((group) => {
        const items = data.planBase.filter((p) => p.kind === group.kind)
        const fresh = newPos.filter((p) => p.kind === group.kind)
        if (items.length + fresh.length === 0) return null
        return (
          <Group key={group.kind} title={group.title}>
            {items.map((p) => (
              <label key={p.categoryId} className="flex min-h-16 items-center justify-between gap-3 px-4 py-2">
                <span className="min-w-0 truncate text-sm font-semibold">{p.name}</span>
                <RupiahInput
                  name={`plan:${p.categoryId}`}
                  defaultValue={initial[p.categoryId]}
                  placeholder="0"
                  aria-label={`Rencana ${p.name}`}
                  className={cn('w-40 shrink-0', values[p.categoryId] !== initial[p.categoryId] && 'border-2 border-primary')}
                />
              </label>
            ))}
            {fresh.map((p) => (
              <NewPosRow key={p.key} pos={p} onChange={(patch) => updateNew(p.key, patch)} onRemove={() => setNewPos((prev) => prev.filter((x) => x.key !== p.key))} />
            ))}
          </Group>
        )
      })}

      <button
        type="button"
        onClick={() => setNewPos((prev) => [...prev, { key: newKey(), name: '', kind: 'flexible', amount: 0 }])}
        className="h-12 cursor-pointer rounded-lg border border-dashed border-input text-sm font-bold text-primary"
      >
        + Tambah pos
      </button>

      {/* Ruang buat bar Simpan yang melayang, biar pos terakhir tetap bisa di-scroll. */}
      {dirty && <div className="h-24" aria-hidden />}
      {dirty && (
        <div className="fixed inset-x-2 bottom-[calc(env(safe-area-inset-bottom)+72px)] z-30 mx-auto flex max-w-md items-center gap-3 rounded-[18px] border border-border bg-surface py-3 pr-3 pl-4 shadow-lg">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-xs text-muted-foreground">Total rencana</span>
            <span className="text-base font-extrabold tabular-nums">{formatRupiah(total)}</span>
            <span className="text-xs text-muted-foreground">
              {[changed > 0 && `${changed} perubahan`, added > 0 && `${added} pos baru`].filter(Boolean).join(' · ') || 'Isi nama pos baru'}
            </span>
          </span>
          <Button type="button" size="lg" disabled={save.isPending} onClick={() => save.mutate()} className="h-12 shrink-0 px-5 text-base font-extrabold">
            {save.isPending ? 'Menyimpan…' : 'Simpan rencana'}
          </Button>
        </div>
      )}
      {save.error && (
        <p role="alert" className="text-sm font-bold text-danger">
          {save.error.message}
        </p>
      )}
    </form>
  )
}

/** Pos baru di Rencana: nama, jenis, nominal. Baru aktif mulai siklus depan. */
function NewPosRow({ pos, onChange, onRemove }: { pos: NewPos; onChange: (patch: Partial<NewPos>) => void; onRemove: () => void }) {
  return (
    <div className="flex flex-col gap-2 px-4 py-3">
      <div className="flex items-center gap-2">
        <input
          value={pos.name}
          onChange={(event) => onChange({ name: event.currentTarget.value })}
          // Enter nggak boleh submit apa-apa.
          onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
          placeholder="Nama pos baru"
          maxLength={40}
          aria-label="Nama pos baru"
          className="h-11 min-w-0 flex-1 rounded-md border border-input bg-surface px-3 text-base font-semibold outline-none focus-visible:border-primary"
        />
        <button type="button" aria-label="Hapus pos baru" onClick={onRemove} className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground">
          <CloseIcon size={18} aria-hidden />
        </button>
      </div>
      <div className="flex items-center gap-2">
        <Select
          aria-label="Jenis pos"
          value={pos.kind}
          onChange={(event) => onChange({ kind: event.currentTarget.value as CategoryKind })}
          className="h-11 flex-1 text-sm"
        >
          <option value="fixed">Utama</option>
          <option value="flexible">Sekunder</option>
          <option value="saving">Tabungan</option>
        </Select>
        <span className="flex h-11 w-40 shrink-0 items-center gap-1.5 rounded-md border border-input bg-surface px-3">
          <input
            value={pos.amount ? pos.amount.toLocaleString('id-ID') : ''}
            onChange={(event) => onChange({ amount: parseRupiahInput(event.currentTarget.value) })}
            inputMode="numeric"
            placeholder="0"
            aria-label="Nominal pos baru"
            className="min-w-0 flex-1 bg-transparent text-right text-base font-semibold tabular-nums outline-none"
          />
        </span>
      </div>
    </div>
  )
}
