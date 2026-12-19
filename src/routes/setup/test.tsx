import { createFileRoute } from '@tanstack/react-router'
import { TestStep } from '@/features/setup'

export const Route = createFileRoute('/setup/test')({
  component: TestStep,
})
