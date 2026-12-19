import { type PointerEvent, type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/cn'

type SheetProps = {
  /** Judul buat pembaca layar. */
  label: string
  /** Dipanggil setelah animasi tutup selesai. */
  onClose: () => void
  /** Bagian atas (judul, tombol) yang ikut jadi pegangan tarik. Fungsi = dapat `close` beranimasi. */
  header?: ReactNode | ((close: () => void) => ReactNode)
  /** Fungsi = dapat `close` beranimasi (mis. tutup setelah simpan). */
  children: ReactNode | ((close: () => void) => ReactNode)
  className?: string
}

/** Tarik lebih dari ini (px) atau lempar lebih cepat dari ini (px/ms) = tutup. */
const CLOSE_DISTANCE = 120
const CLOSE_VELOCITY = 0.5
const DURATION_MS = 280

const noopSubscribe = () => () => {}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Bottom sheet ala drawer native: naik dari bawah, bisa ditarik turun lewat pegangan/header,
 * tap area gelap atau Escape buat tutup. Dirender kondisional oleh pemanggilnya.
 */
export function Sheet({ label, onClose, header, children, className }: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ startY: number; lastY: number; lastT: number; velocity: number } | null>(null)
  const [closing, setClosing] = useState(false)
  // false saat SSR & hydrate, true setelahnya: portal baru dirender di client.
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false)

  function close() {
    if (closing) return
    setClosing(true)
    const panel = panelRef.current
    if (!panel || prefersReducedMotion()) return onClose()
    panel.style.transition = `transform ${DURATION_MS}ms cubic-bezier(0.32, 0.72, 0, 1)`
    panel.style.transform = 'translateY(100%)'
    if (backdropRef.current) {
      backdropRef.current.style.transition = `opacity ${DURATION_MS}ms ease`
      backdropRef.current.style.opacity = '0'
    }
    window.setTimeout(onClose, DURATION_MS)
  }

  // Kunci scroll halaman di belakang + Escape. Efek DOM murni, nggak ada state.
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
    // close() aman dipakai dari closure pertama: cuma membaca ref & setter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    // Biar tombol/input di header tetap bisa di-tap.
    if ((event.target as HTMLElement).closest('button, a, input, select, textarea')) return
    drag.current = { startY: event.clientY, lastY: event.clientY, lastT: event.timeStamp, velocity: 0 }
    event.currentTarget.setPointerCapture(event.pointerId)
    if (panelRef.current) panelRef.current.style.transition = 'none'
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current
    const panel = panelRef.current
    if (!state || !panel) return
    const dy = Math.max(0, event.clientY - state.startY)
    const dt = Math.max(1, event.timeStamp - state.lastT)
    state.velocity = (event.clientY - state.lastY) / dt
    state.lastY = event.clientY
    state.lastT = event.timeStamp
    panel.style.transform = `translateY(${dy}px)`
    if (backdropRef.current) backdropRef.current.style.opacity = String(Math.max(0, 1 - dy / panel.offsetHeight))
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current
    const panel = panelRef.current
    drag.current = null
    if (!state || !panel) return
    const dy = event.clientY - state.startY
    if (dy > CLOSE_DISTANCE || state.velocity > CLOSE_VELOCITY) return close()
    panel.style.transition = `transform ${DURATION_MS}ms cubic-bezier(0.32, 0.72, 0, 1)`
    panel.style.transform = ''
    if (backdropRef.current) {
      backdropRef.current.style.transition = `opacity ${DURATION_MS}ms ease`
      backdropRef.current.style.opacity = ''
    }
  }

  if (!mounted) return null

  // Portal ke body: sheet di dalam sheet nggak kejebak transform panel induknya.
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={label} className="fixed inset-0 z-50 flex flex-col justify-end">
      <div
        ref={backdropRef}
        aria-hidden
        onClick={close}
        className="absolute inset-0 animate-[sheet-fade_280ms_ease] bg-foreground/45 motion-reduce:animate-none"
      />
      <div
        ref={panelRef}
        className="relative mx-auto flex max-h-[calc(100dvh-env(safe-area-inset-top)-24px)] w-full max-w-md animate-[sheet-up_320ms_cubic-bezier(0.32,0.72,0,1)] flex-col rounded-t-3xl bg-background shadow-[0_-8px_32px_rgba(27,27,34,0.18)] motion-reduce:animate-none"
      >
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="shrink-0 touch-none px-5 pt-2.5 pb-3 select-none"
        >
          <span aria-hidden className="mx-auto mb-3 block h-1.25 w-10 rounded-full bg-input" />
          {/* Tutup buat pembaca layar; secara visual cukup tarik turun atau tap area gelap. */}
          <button type="button" onClick={close} className="sr-only">
            Tutup
          </button>
          {typeof header === 'function' ? header(close) : header}
        </div>
        <div
          className={cn(
            'flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-5 pb-[calc(env(safe-area-inset-bottom)+20px)]',
            className,
          )}
        >
          {typeof children === 'function' ? children(close) : children}
        </div>
      </div>
    </div>,
    document.body,
  )
}
