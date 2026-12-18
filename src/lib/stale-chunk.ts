// Setelah deploy baru, PWA yang masih kebuka minta chunk lama yang sudah hilang dari server.
// Solusinya reload sekali ke versi baru. Guard 10 detik mencegah reload berulang terus
// kalau ternyata servernya yang memang error.
const RELOAD_KEY = 'catat:stale-chunk-reload'
const RELOAD_GUARD_MS = 10_000

const STALE_CHUNK_PATTERNS = [
  'Failed to fetch dynamically imported module', // Chrome
  'Importing a module script failed', // Safari
  'error loading dynamically imported module', // Firefox
]

export function isStaleChunkError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return STALE_CHUNK_PATTERNS.some((pattern) => message.includes(pattern))
}

/** Reload sekali. Return false kalau barusan sudah reload (biar nggak loop). */
export function reloadOnceForStaleChunk(): boolean {
  const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0)
  if (Date.now() - last < RELOAD_GUARD_MS) return false
  sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  window.location.reload()
  return true
}

/** Dipasang inline di <head> supaya aktif sebelum modul app dimuat. */
export const staleChunkListenerScript = `window.addEventListener('vite:preloadError',function(e){var k='${RELOAD_KEY}';var l=Number(sessionStorage.getItem(k)||0);if(Date.now()-l<${RELOAD_GUARD_MS})return;e.preventDefault();sessionStorage.setItem(k,String(Date.now()));location.reload()})`
