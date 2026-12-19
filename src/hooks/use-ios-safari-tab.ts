import { useSyncExternalStore } from 'react'

function subscribe() {
  return () => {}
}

/** Dibuka dari ikon Home Screen (PWA), bukan tab browser. */
function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    ('standalone' in navigator && (navigator as Navigator & { standalone?: boolean }).standalone === true)
  )
}

/** iPhone/iPad yang membuka Catat di tab Safari biasa, bukan dari ikon Home Screen. */
function isIosSafariTab(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) && !isStandalone()
}

/**
 * Server selalu `false`, client membaca browser saat hydrate. Tanpa useEffect/useState,
 * dan nggak bikin hydration mismatch.
 */
export function useIosSafariTab(): boolean {
  return useSyncExternalStore(subscribe, isIosSafariTab, () => false)
}

/** `true` kalau Catat dibuka dari Home Screen. Server selalu `false`. */
export function useStandalone(): boolean {
  return useSyncExternalStore(subscribe, isStandalone, () => false)
}
