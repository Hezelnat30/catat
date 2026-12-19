import { createFileRoute } from '@tanstack/react-router'
import { BackTapStep } from '@/features/setup'

export const Route = createFileRoute('/setup/back-tap')({
  component: BackTapStep,
})
