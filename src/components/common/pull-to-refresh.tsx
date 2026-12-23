import { useQueryClient } from '@tanstack/react-query'
import { type ReactNode, type TouchEvent, useRef, useState } from 'react'
import { icons } from '@/constants/icons'
import { cn } from '@/lib/cn'

const RefreshIcon = icons.refresh

/** Jarak tarik (px, setelah diredam) yang memicu refresh. */
const TRIGGER = 64
const MAX_PULL = 96
/** Gerakan pertama harus ke bawah lebih dari ke samping (geser grafik nggak ikut). */
const LOCK_SLOP = 8

/**
 * Tarik halaman dari paling atas buat ambil data terbaru. Pantulan karet bawaan browser dimatikan
 * (`overscroll-behavior-y: none` di styles.css), jadi ini satu-satunya tarik-untuk-refresh.
 * Refresh = refetch query yang lagi tampil, bukan reload halaman: cepat dan posisi tetap.
 *
 * Komponen ini cuma me-render ulang indikator: `children` dari parent nggak ikut di-render ulang
 * saat jari bergerak (elemennya sama).
 */
export function PullToRefresh({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [pull, setPull] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const start = useRef<{ x: number; y: number } | null>(null)
  const locked = useRef<'pull' | 'ignore' | null>(null)

  function onTouchStart(event: TouchEvent) {
    const touch = event.touches[0]
    // Cuma dari paling atas halaman, satu jari, dan nggak sedang refresh.
    if (!touch || event.touches.length > 1 || refreshing || window.scrollY > 0) {
      start.current = null
      return
    }
    start.current = { x: touch.clientX, y: touch.clientY }
    locked.current = null
  }

  function onTouchMove(event: TouchEvent) {
    const touch = event.touches[0]
    if (!start.current || !touch) return
    const dy = touch.clientY - start.current.y
    const dx = touch.clientX - start.current.x
    if (locked.current === null) {
      if (Math.abs(dy) < LOCK_SLOP && Math.abs(dx) < LOCK_SLOP) return
      locked.current = dy > Math.abs(dx) && window.scrollY <= 0 ? 'pull' : 'ignore'
    }
    if (locked.current !== 'pull') return
    // Redam: makin jauh makin berat, kayak tarik di app native.
    setPull(Math.min(MAX_PULL, Math.max(0, dy) * 0.5))
  }

  async function onTouchEnd() {
    const shouldRefresh = locked.current === 'pull' && pull >= TRIGGER
    start.current = null
    locked.current = null
    if (!shouldRefresh) {
      setPull(0)
      return
    }
    setRefreshing(true)
    setPull(TRIGGER)
    try {
      await queryClient.refetchQueries({ type: 'active' })
    } finally {
      setRefreshing(false)
      setPull(0)
    }
  }

  const progress = Math.min(1, pull / TRIGGER)

  return (
    <div onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd}>
      <div
        aria-hidden={!refreshing}
        role={refreshing ? 'status' : undefined}
        className={cn(
          'pointer-events-none fixed inset-x-0 top-[env(safe-area-inset-top)] z-40 flex justify-center',
          pull === 0 && !refreshing && 'invisible',
        )}
        style={{ transform: `translateY(${pull - 40}px)` }}
      >
        <span className="flex size-10 items-center justify-center rounded-full border border-border bg-surface text-primary shadow-sm">
          <RefreshIcon
            size={20}
            aria-label={refreshing ? 'Memuat data terbaru' : undefined}
            className={cn(refreshing && 'animate-spin')}
            style={refreshing ? undefined : { transform: `rotate(${progress * 270}deg)`, opacity: 0.4 + progress * 0.6 }}
          />
        </span>
      </div>
      {children}
    </div>
  )
}
