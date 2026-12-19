import { createFileRoute } from '@tanstack/react-router'
import { InstallStep } from '@/features/setup'

export const Route = createFileRoute('/setup/pasang')({
  component: InstallStep,
})
