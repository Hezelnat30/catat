import { createFileRoute } from '@tanstack/react-router'
import { InstallStep } from '@/features/setup'

export const Route = createFileRoute('/setup/install')({
  component: InstallStep,
})
