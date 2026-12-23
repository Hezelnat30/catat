import { useMutation } from '@tanstack/react-query'
import { showToast } from '@/components/ui/toast'
import { enablePush, requestPushPermission } from '../lib/push'

/** Tombol "Nyalakan notifikasi": izin diminta sinkron di tap, sisanya lewat mutation. */
export function useEnablePush(onEnabled?: () => void) {
  const mutation = useMutation({
    mutationFn: enablePush,
    onSuccess: () => {
      showToast({ title: 'Notifikasi nyala', description: 'Pengingat gajian & catatan masuk ke HP ini.' })
      onEnabled?.()
    },
  })

  function enable() {
    mutation.mutate(requestPushPermission())
  }

  return { enable, isPending: mutation.isPending, error: mutation.error }
}
