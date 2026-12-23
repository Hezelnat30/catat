import { createFileRoute } from '@tanstack/react-router'
import { BackTapStep, IosOnlyStep } from '@/features/setup'

export const Route = createFileRoute('/setup/back-tap')({
  component: () => (
    <IosOnlyStep>
      <BackTapStep />
    </IosOnlyStep>
  ),
})
