import { useMutation } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useIsIos } from '@/hooks/use-install-platform'
import { completeSetup } from '../server/save-setup'
import { FormError, SetupPrimaryButton, SetupShell } from './setup-shell'
import { useEnterApp } from './use-enter-app'

/** Penutup setup di HP selain iPhone yang terlanjur sampai langkah Shortcut (mis. lanjut dari iPhone). */
function ManualSetupFinish() {
  const enterApp = useEnterApp()
  const finish = useMutation({ mutationFn: () => completeSetup({ data: null }), onSuccess: enterApp })

  return (
    <SetupShell
      step="anggaran"
      title="Siap dipakai"
      description="Catat otomatis pakai Back Tap cuma ada di iPhone. Di HP ini kamu nyatet lewat tombol + di tengah bawah, rekening dan anggaran tetap sama."
      footer={
        <>
          <FormError error={finish.error} />
          <SetupPrimaryButton type="button" onClick={() => finish.mutate()} pending={finish.isPending}>
            Selesai, mulai nyatet
          </SetupPrimaryButton>
        </>
      }
    >
      {null}
    </SetupShell>
  )
}

/** Langkah khusus iPhone (Shortcut, Back Tap, Tes). `null` (belum tahu) dianggap iPhone. */
export function IosOnlyStep({ children }: { children: ReactNode }) {
  return useIsIos() === false ? <ManualSetupFinish /> : children
}
