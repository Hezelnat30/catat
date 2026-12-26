import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { showToast } from '@/components/ui/toast'
import type { CategoryKind } from '@/lib/budget'
import { invalidateMoneyQueries } from '@/lib/query'
import { updateCategoryAndBudget } from '../server/mutations'
import type { CategoryDetail } from '../types'

type EditCategoryValues = { name: string; kind: CategoryKind; amount: number }

/** Form "Ubah pos": nilai awal dari data pos, simpan, lalu refresh data uang. */
export function useEditCategoryForm(category: CategoryDetail, isCurrent: boolean) {
  const queryClient = useQueryClient()
  const canChangeKind = isCurrent && category.kind !== 'saving'

  const form = useForm<EditCategoryValues>({
    defaultValues: { name: category.name, kind: category.kind, amount: category.budget },
  })

  const { mutate, isPending, error } = useMutation({
    mutationFn: ({ name, kind, amount }: EditCategoryValues) =>
      updateCategoryAndBudget({
        data: {
          cycleId: category.cycle.id,
          categoryId: category.categoryId,
          name: name.trim(),
          kind: canChangeKind && kind !== 'saving' ? kind : undefined,
          amount,
          forward: isCurrent && !category.planned,
        },
      }),
    onSuccess: async () => {
      await invalidateMoneyQueries(queryClient)
      showToast({ title: 'Perubahan tersimpan' })
    },
  })

  const submit = (onSaved: () => void) => form.handleSubmit((values) => mutate(values, { onSuccess: onSaved }))

  return { form, canChangeKind, submit, isPending, error }
}
