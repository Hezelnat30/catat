import tailwindcss from '@tailwindcss/vite'
import { devtools } from '@tanstack/devtools-vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'

export default defineConfig(({ command }) => {
  const isBuild = command === 'build'

  return {
    resolve: { tsconfigPaths: true },
    plugins: [
      devtools(),
      tailwindcss(),
      tanstackStart(),
      // Function Vercel di Singapura (sin1), satu region dengan Supabase (ap-southeast-1).
      // Default Vercel iad1 (AS): tiap query ke Supabase bolak-balik ~200 ms, dan SSR
      // halaman pertama nunggu 4–5 query berurutan sebelum HTML (termasuk splash) dikirim.
      // Cron harian 01.00 UTC = 08.00 WIB (PRD bagian 7.2). Vercel mengirim header
      // `Authorization: Bearer ${CRON_SECRET}` otomatis kalau env CRON_SECRET di-set.
      isBuild &&
        nitro({
          vercel: {
            functions: { regions: ['sin1'] },
            config: { version: 3, crons: [{ path: '/api/cron/daily', schedule: '0 1 * * *' }] },
          },
        }),
      viteReact(),
    ],
  }
})
