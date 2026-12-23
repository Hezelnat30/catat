import type { QueryClient } from '@tanstack/react-query'
import { HeadContent, Outlet, Scripts, createRootRouteWithContext } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { SplashScreen } from '@/components/common'
import { staleChunkListenerScript } from '@/lib/stale-chunk'
import appCss from '@/styles.css?url'

// Splash cuma sekali per sesi; dijalankan sebelum paint supaya nggak kedip.
// Service worker cuma di produksi: di dev bentrok dengan HMR Vite. Didaftarkan setelah load
// supaya nggak rebutan bandwidth dengan pembukaan pertama.
const registerServiceWorkerScript = `if('serviceWorker' in navigator)window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})})`

const splashOncePerSessionScript = `try{var k='catat:splash';if(sessionStorage.getItem(k))document.documentElement.setAttribute('data-splash-seen','');else sessionStorage.setItem(k,'1')}catch(e){}`

function RootDocument({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: script splash menambah atribut ke <html> sebelum hydrate.
    <html lang="id" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <SplashScreen />
        {children}
        <Scripts />
      </body>
    </html>
  )
}

function RootComponent() {
  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  )
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      // Satu tema terang, termasuk di perangkat dark mode (PRD bagian 9.1).
      { name: 'theme-color', content: '#f5f4f0' },
      { name: 'color-scheme', content: 'light' },
      { title: 'Catat' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      // .ico untuk browser lama (sizes="32x32" supaya browser modern tetap pilih SVG).
      { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      { rel: 'manifest', href: '/manifest.webmanifest' },
    ],
    // Reload otomatis kalau chunk lama hilang setelah deploy.
    scripts: [
      { children: staleChunkListenerScript },
      { children: splashOncePerSessionScript },
      ...(import.meta.env.PROD ? [{ children: registerServiceWorkerScript }] : []),
    ],
  }),
  component: RootComponent,
})
