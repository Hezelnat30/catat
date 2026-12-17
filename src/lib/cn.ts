import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// Daftarkan token custom dari styles.css supaya tailwind-merge nggak salah kira.
// Tanpa ini `text-2xs` dianggap warna, jadi `cn('text-2xs', 'text-muted-foreground')` membuang salah satunya.
const twMerge = extendTailwindMerge({
  extend: {
    theme: { text: ['2xs'] },
  },
})

/** Gabung class kondisional (clsx) lalu rapikan class Tailwind yang bentrok (tailwind-merge). */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
