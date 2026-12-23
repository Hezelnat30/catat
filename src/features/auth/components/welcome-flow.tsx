import { useInstallPlatform } from '@/hooks/use-install-platform'
import { InstallScreen } from './install-screen'
import { SignInScreen } from './sign-in-screen'
import { WelcomeShell } from './welcome-shell'

type WelcomeFlowProps = {
  callbackFailed: boolean
  /** User memilih "lanjut di browser" dari layar Pasang. */
  inBrowser: boolean
}

/**
 * Sebelum login (soft gate): HP yang belum memasang Catat lihat panduan Pasang dulu, baru Masuk.
 * Dibuka dari Home Screen, atau di desktop, langsung Masuk. Platform baru diketahui di client.
 */
export function WelcomeFlow({ callbackFailed, inBrowser }: WelcomeFlowProps) {
  const platform = useInstallPlatform()

  // SSR & hydrate: belum tahu platformnya. Splash menutupi frame ini di pembukaan pertama.
  if (platform === null) return <WelcomeShell />
  if (platform === 'desktop') return <SignInScreen callbackFailed={callbackFailed} />
  // Gagal login (balik dari callback) = user sudah sempat lewat Pasang, jangan dipaksa ulang.
  if (platform !== 'standalone' && !inBrowser && !callbackFailed) return <InstallScreen platform={platform} />
  return <SignInScreen callbackFailed={callbackFailed} step={2} />
}
