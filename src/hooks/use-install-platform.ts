import { useSyncExternalStore } from 'react'

/** Konteks tempat Catat dibuka, buat menentukan panduan pasang ke Home Screen. */
export type InstallPlatform = 'standalone' | 'ios-safari' | 'ios-other' | 'in-app' | 'android' | 'desktop'

function subscribe() {
  return () => {}
}

// Browser di dalam aplikasi lain (Instagram, Facebook, LINE, TikTok, app Google) nggak bisa pasang PWA.
const IN_APP_BROWSER = /FBAN|FBAV|Instagram|Line\/|TikTok|musical_ly|Twitter|GSA\//

/** iPhone/iPad, termasuk yang dibuka dari Home Screen. iPadOS 13+ ngaku Macintosh; bedanya layar sentuh. */
function isIosDevice(): boolean {
  const ua = navigator.userAgent
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
}

/** Dibuka dari ikon Home Screen (PWA terpasang), bukan tab browser. Client only. */
export function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    ('standalone' in navigator && (navigator as Navigator & { standalone?: boolean }).standalone === true)
  )
}

function detectPlatform(): InstallPlatform {
  if (isStandalone()) return 'standalone'

  const ua = navigator.userAgent
  if (IN_APP_BROWSER.test(ua)) return 'in-app'
  if (isIosDevice()) return /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/.test(ua) ? 'ios-other' : 'ios-safari'
  if (/Android/.test(ua)) return 'android'
  return 'desktop'
}

/**
 * Server selalu `null` (belum tahu), client membaca browser saat hydrate. Tanpa
 * useEffect/useState, dan nggak bikin hydration mismatch.
 */
export function useInstallPlatform(): InstallPlatform | null {
  return useSyncExternalStore(subscribe, detectPlatform, () => null)
}

/**
 * Catat otomatis (Shortcut + Back Tap) cuma ada di iOS. `null` = belum tahu (SSR/hydrate):
 * pemanggil sebaiknya menganggapnya iPhone supaya tampilan awal nggak loncat untuk mayoritas user.
 */
export function useIsIos(): boolean | null {
  return useSyncExternalStore(subscribe, isIosDevice, () => null)
}
