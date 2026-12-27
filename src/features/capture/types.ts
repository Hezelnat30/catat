import type { ApiResponse } from '@/types/api'

/** Respon /api/capture supaya Shortcut bisa menampilkan notifikasi. */
export type CaptureResponseBody = ApiResponse<'draft' | 'duplicate' | 'needs_review' | 'ignored' | 'error'>

export type CaptureRequest = {
  text: string
  capturedAt: string | null
}

export type SourceApp = 'mybca' | 'blu' | 'mandiri' | 'seabank' | 'jago' | 'unknown'

/** Hasil parser struk (PRD bagian 8.2). */
export type ParsedReceipt = {
  sourceApp: SourceApp
  kind: 'expense' | 'transfer' | 'unknown'
  amount: number | null // rupiah integer
  merchant: string | null
  occurredAt: string | null // ISO dengan offset +07:00
  ref: string | null
  appCategory: string | null
  transfer?: { toLast4: string | null; toBank: string | null }
  confidence: 'high' | 'low'
}

export type ParseStatus = 'ok' | 'partial' | 'failed'
