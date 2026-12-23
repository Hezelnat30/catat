import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { PageHeader } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { icons } from '@/constants/icons'
import { formatPeriod } from '@/lib/date'
import { exportCyclesQueryOptions } from '../queries'

const DownloadIcon = icons.exportCsv

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches
}

/**
 * Ambil CSV lewat fetch (cookie sesi ikut), lalu: di PWA Home Screen pakai share sheet
 * (iPhone standalone nggak bisa unduh biasa), di browser biasa unduh lewat link sementara.
 */
async function downloadCsv(cycleId: string) {
  const response = await fetch(`/api/export?cycle=${encodeURIComponent(cycleId)}`, { credentials: 'same-origin' })
  if (!response.ok) throw new Error((await response.text()) || 'Gagal bikin CSV')
  const filename = /filename="([^"]+)"/.exec(response.headers.get('Content-Disposition') ?? '')?.[1] ?? 'catat.csv'
  const blob = await response.blob()
  const file = new File([blob], filename, { type: 'text/csv' })

  if (isStandalone() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename })
    } catch (error) {
      // Share sheet ditutup user: bukan error.
      if (error instanceof DOMException && error.name === 'AbortError') return
      throw error
    }
    return
  }

  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

/** Pengaturan → Unduh CSV: pilih siklus, unduh semua transaksinya. */
export function ExportScreen({ currentCycleId }: { currentCycleId: string }) {
  const { data: cycles } = useSuspenseQuery(exportCyclesQueryOptions())
  const [cycleId, setCycleId] = useState(cycles.some((c) => c.id === currentCycleId) ? currentCycleId : (cycles[0]?.id ?? ''))
  const download = useMutation({ mutationFn: () => downloadCsv(cycleId) })

  return (
    <div className="flex flex-col gap-4 py-6">
      <PageHeader title="Unduh CSV" back={{ to: '/settings', label: 'Pengaturan' }} />
      <p className="px-1 text-sm text-muted-foreground">
        Semua transaksi satu siklus: tanggal, tipe, nominal, pos, dari, ke, merchant, catatan, ref. Bisa dibuka di Excel,
        Numbers, atau Google Sheets.
      </p>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="export-cycle" className="text-sm text-muted-foreground">
          Siklus
        </label>
        <Select
          id="export-cycle"
          value={cycleId}
          onChange={(event) => setCycleId(event.currentTarget.value)}
          className="h-11 min-w-44 text-sm"
        >
          {cycles.map((cycle) => (
            <option key={cycle.id} value={cycle.id}>
              {formatPeriod(cycle.startsOn, cycle.endsOn)}
              {cycle.id === currentCycleId ? ' (sekarang)' : ''}
            </option>
          ))}
        </Select>
      </div>
      {download.error && (
        <p role="alert" className="text-sm font-bold text-danger">
          {download.error.message}
        </p>
      )}
      <Button
        size="lg"
        disabled={!cycleId || download.isPending}
        onClick={() => download.mutate()}
        className="h-12 gap-2 text-base font-bold"
      >
        <DownloadIcon size={20} aria-hidden />
        {download.isPending ? 'Menyiapkan…' : 'Unduh CSV'}
      </Button>
    </div>
  )
}
