import { createFileRoute } from '@tanstack/react-router'
import { IosOnlyStep, TestStep } from '@/features/setup'

export const Route = createFileRoute('/setup/test')({
  component: () => (
    <IosOnlyStep>
      <TestStep />
    </IosOnlyStep>
  ),
})
