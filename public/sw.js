/*
 * Service worker Catat (PRD bagian 13, F9.1). Sengaja kecil dan tanpa library.
 *
 * Yang di-cache cuma file statis yang sama untuk semua user:
 * - /assets/* (JS/CSS ber-hash, nggak pernah berubah isinya) → cache dulu, jaringan kalau belum ada.
 * - ikon, manifest, offline.html → cache, diperbarui di belakang.
 * HTML halaman, server function, /api/*, dan Supabase TIDAK pernah di-cache: isinya data
 * keuangan per user, dan harus selalu segar. Kalau jaringan putus saat buka halaman,
 * tampilkan offline.html.
 *
 * Naikkan VERSION kalau strategi di file ini berubah; cache lama dihapus saat activate.
 */
const VERSION = 'v1'
const ASSET_CACHE = `catat-assets-${VERSION}`
const STATIC_CACHE = `catat-static-${VERSION}`
const OFFLINE_URL = '/offline.html'
const STATIC_FILES = [OFFLINE_URL, '/manifest.webmanifest', '/icon-192.png', '/apple-touch-icon.png', '/favicon.svg']
const MAX_ASSETS = 200

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(STATIC_FILES))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== ASSET_CACHE && k !== STATIC_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

async function trimAssets() {
  const cache = await caches.open(ASSET_CACHE)
  const keys = await cache.keys()
  // Urutan keys = urutan masuk: buang yang paling lama (chunk dari deploy lama).
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_ASSETS)).map((k) => cache.delete(k)))
}

async function cacheFirst(request) {
  const cache = await caches.open(ASSET_CACHE)
  const hit = await cache.match(request)
  if (hit) return hit
  const response = await fetch(request)
  if (response.ok) {
    await cache.put(request, response.clone())
    trimAssets()
  }
  return response
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(STATIC_CACHE)
  const hit = await cache.match(request)
  const network = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone())
      return response
    })
    .catch(() => hit)
  return hit || network
}

async function networkOrOffline(request) {
  try {
    return await fetch(request)
  } catch {
    const cache = await caches.open(STATIC_CACHE)
    return (await cache.match(OFFLINE_URL)) || Response.error()
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(networkOrOffline(request))
    return
  }
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request))
    return
  }
  if (STATIC_FILES.includes(url.pathname)) {
    event.respondWith(staleWhileRevalidate(request))
  }
  // Sisanya (/_serverFn, /api, dll.) lewat jaringan biasa, nggak disentuh.
})

// ── Web Push (F9.2, PRD bagian 11) ─────────────────────────────────────────────
// Payload dari server: { title, body, url, tag }. Isi dienkripsi sampai ke HP ini.
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = {}
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Catat', {
      body: data.body || '',
      tag: data.tag,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      data: { url: typeof data.url === 'string' ? data.url : '/' },
    }),
  )
})

// Tap notif → buka halaman tujuan di app (cuma path di origin sendiri).
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(event.notification.data?.url || '/', self.location.origin)
  if (target.origin !== self.location.origin) return

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windows) => {
      const open = windows[0]
      if (open && 'navigate' in open) {
        await open.focus()
        return open.navigate(target.href)
      }
      return self.clients.openWindow(target.href)
    }),
  )
})
