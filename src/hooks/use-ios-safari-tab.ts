import { useSyncExternalStore } from 'react'

function subscribe() {
  return () => {}
}

/** iPhone/iPad yang membuka Catat di tab Safari biasa, bukan dari ikon Home Screen. */
function isIosSafariTab(): boolean {
  const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent)
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    ('standalone' in navigator && (navigator as Navigator & { standalone?: boolean }).standalone === true)
  return isIos && !standalone
}

/**
 * Server selalu `false`, client membaca browser saat hydrate. Tanpa useEffect/useState,
 * dan nggak bikin hydration mismatch.
 */
export function useIosSafariTab(): boolean {
  return useSyncExternalStore(subscribe, isIosSafariTab, () => false)
}
