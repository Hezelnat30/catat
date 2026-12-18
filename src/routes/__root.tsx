import appCss from '@/styles.css?url'
import type { QueryClient } from '@tanstack/react-query'
import { HeadContent, Outlet, Scripts, createRootRouteWithContext } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { staleChunkListenerScript } from '@/lib/stale-chunk'

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <head>
        <HeadContent />
      </head>
      <body>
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
      // Manifest minimal (standalone) dimajukan dari F8 untuk tes login Home Screen.
      { rel: 'manifest', href: '/manifest.webmanifest' },
    ],
    // Reload otomatis kalau chunk lama hilang setelah deploy.
    scripts: [{ children: staleChunkListenerScript }],
  }),
  component: RootComponent,
})
