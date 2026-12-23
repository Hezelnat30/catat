import { createFileRoute, redirect } from '@tanstack/react-router'
import { PageSkeleton } from '@/components/common'
import { NotificationSettingsScreen, notificationPrefsQueryOptions } from '@/features/notifications'

export const Route = createFileRoute('/_app/settings/notifications')({
  // Rilis bertahap: akun yang belum dibuka balik ke Pengaturan.
  beforeLoad: ({ context }) => {
    if (!context.user.canUsePush) throw redirect({ to: '/settings' })
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(notificationPrefsQueryOptions()),
  pendingComponent: PageSkeleton,
  component: NotificationSettingsScreen,
})
