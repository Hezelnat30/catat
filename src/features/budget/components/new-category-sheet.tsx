import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { RupiahInput } from '@/components/common/forms'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { Sheet } from '@/components/ui/sheet'
import { showToast } from '@/components/ui/toast'
import { parseRupiahInput } from '@/lib/money'
import { invalidateMoneyQueries } from '@/lib/query'
import { addCategory } from '../server/mutations'

type Kind = 'fixed' | 'flexible' | 'saving'

/** "+ Tambah pos" di halaman Anggaran: nama, jenis, anggaran siklus ini. */
export function NewCategorySheet({ cycleId, onClose }: { cycleId: string; onClose: () => void }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [kind, setKind] = useState<Kind>('flexible')

  const create = useMutation({
    mutationFn: (input: { name: string; amount: number }) => addCategory({ data: { cycleId, kind, ...input } }),
    onSuccess: async (categoryId, input) => {
      await invalidateMoneyQueries(queryClient)
      showToast({ title: `Pos ${input.name} ditambah` })
      navigate({ to: '/budget/$categoryId', params: { categoryId }, search: { cycle: cycleId } })
    },
  })

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    create.mutate({ name: String(form.get('name') ?? ''), amount: parseRupiahInput(String(form.get('amount') ?? '')) })
  }

  return (
    <Sheet label="Tambah pos" onClose={onClose} header={<h2 className="text-xl font-extrabold">Tambah pos</h2>}>
      <form onSubmit={onSubmit} className="flex flex-col gap-3.5">
        <input
          name="name"
          required
          maxLength={40}
          placeholder="Nama pos, mis. Kirim ortu"
          aria-label="Nama pos"
          className="h-12 rounded-md border border-input bg-surface px-3 text-base outline-none focus-visible:border-primary"
        />
        <Segmented
          label="Jenis pos"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'fixed', label: 'Utama' },
            { value: 'flexible', label: 'Sekunder' },
            { value: 'saving', label: 'Tabungan' },
          ]}
        />
        <label className="flex min-h-14 items-center justify-between gap-3 rounded-md border border-border bg-surface px-4">
          <span className="text-sm text-muted-foreground">Anggaran siklus ini</span>
          <span className="flex items-center gap-1.5">
            <span className="text-sm text-muted-foreground">Rp</span>
            <RupiahInput name="amount" defaultValue={0} placeholder="0" className="w-32" />
          </span>
        </label>
        {create.error && (
          <p role="alert" className="text-sm font-bold text-danger">
            {create.error.message}
          </p>
        )}
        <Button type="submit" size="lg" disabled={create.isPending} className="h-12 text-base font-bold">
          {create.isPending ? 'Menambah…' : 'Tambah pos'}
        </Button>
      </form>
    </Sheet>
  )
}
