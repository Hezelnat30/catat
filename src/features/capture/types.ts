/** Bentuk respon /api/capture, sukses maupun error, supaya Shortcut selalu bisa tampilkan notif. */
export type CaptureResponseBody = {
  status: 'draft' | 'duplicate' | 'needs_review' | 'error'
  title: string
  body: string
}

export type CaptureRequest = {
  text: string
  capturedAt: string | null
}

export type SourceApp = 'mybca' | 'blu' | 'unknown'

/** Hasil parser struk (PRD bagian 8.2). */
export type ParsedReceipt = {
  sourceApp: SourceApp
  kind: 'expense' | 'transfer' | 'unknown'
  amount: number | null // rupiah integer
  merchant: string | null
  occurredAt: string | null // ISO dengan offset +07:00
  ref: string | null
  appCategory: string | null
  transfer?: { toLast4: string | null; toBank: string | null; fee: number }
  confidence: 'high' | 'low'
}

export type ParseStatus = 'ok' | 'partial' | 'failed'
