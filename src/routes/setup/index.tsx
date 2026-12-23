import { createFileRoute, redirect } from '@tanstack/react-router'
import { SETUP_PATHS, SETUP_STEPS, type SetupStep } from '@/features/setup'

/** `/setup` → langkah terakhir yang tersimpan di `profiles.setup_step` (kosong = `rekening`). */
export const Route = createFileRoute('/setup/')({
  beforeLoad: ({ context }) => {
    const saved = context.user.setupStep
    const step: SetupStep = SETUP_STEPS.includes(saved as SetupStep) ? (saved as SetupStep) : 'rekening'
    throw redirect({ to: SETUP_PATHS[step] })
  },
})
