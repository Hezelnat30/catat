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
      isBuild && nitro({ vercel: { functions: { regions: ['sin1'] } } }),
      viteReact(),
    ],
  }
})
