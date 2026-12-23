import { useMutation } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { SETUP_PATHS } from '../constants'
import { saveSetupPayday } from '../server/save-setup'
import type { SetupState } from '../types'
import { PaydayFields, type PaydayValue } from './payday-fields'
import { FormError, SetupPrimaryButton, SetupShell } from './setup-shell'

/** Langkah 2: tanggal gajian, aturan weekend, rekening gaji, preview 2 gajian berikutnya. */
export function PaydayStep({ state }: { state: SetupState }) {
  const navigate = useNavigate()
  const regularWallets = state.wallets.filter((w) => w.kind === 'regular')
  const [value, setValue] = useState<PaydayValue>({
    day: state.payday.day ?? 25,
    rule: state.payday.rule,
    salaryWalletId: state.payday.salaryWalletId ?? regularWallets[0]?.id ?? '',
  })

  const mutation = useMutation({
    mutationFn: () => saveSetupPayday({ data: value }),
    onSuccess: () => navigate({ to: SETUP_PATHS.anggaran }),
  })

  return (
    <SetupShell
      step="gajian"
      title="Gajian tiap tanggal berapa?"
      description="Bisa diubah nanti di Pengaturan → Gajian."
      footer={
        <>
          <FormError error={mutation.error} />
          <SetupPrimaryButton type="button" onClick={() => mutation.mutate()} pending={mutation.isPending}>
            Lanjut ke anggaran
          </SetupPrimaryButton>
        </>
      }
    >
      <PaydayFields
        value={value}
        onChange={setValue}
        wallets={regularWallets}
        today={state.today}
        footnote="Libur nasional diatur manual tiap bulan di Anggaran → Gajian bulan ini."
      />
    </SetupShell>
  )
}
