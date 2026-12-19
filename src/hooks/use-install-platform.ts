import { useSyncExternalStore } from 'react'

/** Konteks tempat Catat dibuka, buat menentukan panduan pasang ke Home Screen. */
export type InstallPlatform = 'standalone' | 'ios-safari' | 'ios-other' | 'in-app' | 'android' | 'desktop'

function subscribe() {
  return () => {}
}

// Browser di dalam aplikasi lain (Instagram, Facebook, LINE, TikTok, app Google) nggak bisa pasang PWA.
const IN_APP_BROWSER = /FBAN|FBAV|Instagram|Line\/|TikTok|musical_ly|Twitter|GSA\//

function detectPlatform(): InstallPlatform {
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    ('standalone' in navigator && (navigator as Navigator & { standalone?: boolean }).standalone === true)
  if (standalone) return 'standalone'

  const ua = navigator.userAgent
  if (IN_APP_BROWSER.test(ua)) return 'in-app'
  // iPadOS 13+ ngaku Macintosh; bedanya ada layar sentuh.
  const isIos = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  if (isIos) return /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/.test(ua) ? 'ios-other' : 'ios-safari'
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
