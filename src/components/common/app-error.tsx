import type { ErrorComponentProps } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { icons } from '@/constants/icons'
import { isStaleChunkError, reloadOnceForStaleChunk } from '@/lib/stale-chunk'

const WarningIcon = icons.warning

/** Halaman error default router. Chunk basi setelah deploy langsung di-reload sekali. */
export function AppError({ error }: ErrorComponentProps) {
  const reloading = typeof window !== 'undefined' && isStaleChunkError(error) && reloadOnceForStaleChunk()

  if (reloading) return null

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-warning-subtle text-foreground">
        <WarningIcon size={24} aria-hidden />
      </span>
      <p className="text-base font-bold">Ada yang nggak beres</p>
      <p className="text-sm text-muted-foreground">Coba muat ulang halamannya.</p>
      <Button size="lg" onClick={() => window.location.reload()}>
        Muat ulang
      </Button>
    </div>
  )
}
