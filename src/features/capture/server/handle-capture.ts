import '@tanstack/react-start/server-only'
import {
  CAPTURE_RATE_LIMIT,
  CAPTURE_RATE_WINDOW_SECONDS,
  CAPTURE_TEXT_MAX_LENGTH,
} from '@/constants/app'
import { getSupabaseAdminClient } from '@/integrations/supabase/admin'
import type { Json } from '@/integrations/supabase/database.types'
import { sha256Hex } from '@/lib/hash'
import { formatRupiah } from '@/lib/money'
import { getParseStatus, hasReceiptEvidence, parseReceipt, toMerchantKey } from '../parsers'
import type { CaptureRequest, CaptureResponseBody, ParseStatus, ParsedReceipt } from '../types'
import { type Suggestion, suggestForReceipt } from './suggest'

const UNIQUE_VIOLATION = '23505'

function reply(httpStatus: number, body: CaptureResponseBody): Response {
  return Response.json(body, { status: httpStatus })
}

const responses = {
  badRequest: () =>
    reply(400, { status: 'error', title: 'Catat gagal: data nggak kebaca', body: 'Coba Back Tap lagi.' }),
  unauthorized: () =>
    reply(401, {
      status: 'error',
      title: 'Kode koneksi nggak valid',
      body: 'Pasang ulang Shortcut dari Pengaturan.',
    }),
  rateLimited: () =>
    reply(429, {
      status: 'error',
      title: 'Kebanyakan kiriman, tunggu sebentar',
      body: 'Coba lagi semenit lagi.',
    }),
  serverError: () =>
    reply(500, { status: 'error', title: 'Catat gagal kirim · Coba Back Tap lagi', body: '' }),
  duplicate: (receipt: ParsedReceipt) =>
    reply(200, {
      status: 'duplicate',
      title: 'Udah tercatat',
      body: receipt.ref
        ? `${receipt.sourceApp === 'blu' ? 'No. Ref' : 'Ref'} ${receipt.ref} udah ada. Nggak dicatat dobel.`
        : 'Struk ini udah ada. Nggak dicatat dobel.',
    }),
  draft: (suggestion: Suggestion, parseStatus: ParseStatus) => reply(200, draftNotification(suggestion, parseStatus)),
  needsReview: () =>
    reply(200, {
      status: 'needs_review',
      title: 'Perlu dicek: nominal nggak kebaca',
      body: 'Draft tetap disimpan. Tap buat isi sendiri.',
    }),
  ignored: () => reply(200, { status: 'ignored', title: 'Bukan struk', body: 'Screenshot nggak masuk draft.' }),
}

const APP_LABELS: Record<ParsedReceipt['sourceApp'], string> = { mybca: 'BCA', blu: 'blu', unknown: '' }

/** Contoh: "−Rp38.400 · Happynest Laundry" / "Masuk draft · BCA · saran pos Laundry". */
function draftNotification({ receipt, categoryName }: Suggestion, parseStatus: ParseStatus): CaptureResponseBody {
  const amount = formatRupiah(receipt.amount ?? 0)
  const title =
    receipt.kind === 'transfer'
      ? ['Transfer ' + amount, receipt.merchant].filter(Boolean).join(' · ')
      : ['\u2212' + amount, receipt.merchant].filter(Boolean).join(' · ')
  const body = [
    'Masuk draft',
    APP_LABELS[receipt.sourceApp],
    categoryName ? `saran pos ${categoryName}` : null,
    parseStatus === 'partial' ? 'perlu dicek' : null,
  ]
    .filter(Boolean)
    .join(' · ')
  return { status: 'draft', title, body }
}

/**
 * Kunci anti dobel (PRD bagian 3.6): ref kalau ada, kalau nggak hash nominal|waktu struk|merchant.
 * Kalau nominal/waktu nggak kebaca, terpaksa hash teks mentah (nggak tahan beda jam status bar).
 */
async function buildDedupeKey(receipt: ParsedReceipt, text: string): Promise<string> {
  const app = receipt.sourceApp
  if (receipt.ref) return `${app}:${receipt.ref}`
  if (receipt.amount !== null && receipt.occurredAt) {
    const merchantKey = receipt.merchant ? toMerchantKey(receipt.merchant) : ''
    return `${app}:${await sha256Hex(`${receipt.amount}|${receipt.occurredAt}|${merchantKey}`)}`
  }
  return `${app}:${await sha256Hex(text.trim())}`
}

function readBearerToken(request: Request): string | null {
  const match = /^Bearer\s+(\S+)$/i.exec(request.headers.get('authorization') ?? '')
  return match?.[1] ?? null
}

async function readCaptureRequest(request: Request): Promise<CaptureRequest | null> {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return null
  }
  if (typeof body !== 'object' || body === null || !('text' in body)) return null

  const { text } = body
  if (typeof text !== 'string' || !text.trim() || text.length > CAPTURE_TEXT_MAX_LENGTH) return null

  const capturedAt = 'capturedAt' in body ? body.capturedAt : undefined
  if (capturedAt === undefined || capturedAt === null) return { text, capturedAt: null }
  if (typeof capturedAt !== 'string' || Number.isNaN(Date.parse(capturedAt))) return null
  return { text, capturedAt }
}

/**
 * POST /api/capture (PRD bagian 7.1): token → rate limit → parser → anti dobel → saran → draft.
 *
 * `user_id` selalu dari lookup token, nggak pernah dari body. Isi teks & token nggak di-log.
 */
export async function handleCapture(request: Request): Promise<Response> {
  const startedAt = Date.now()
  const log = (userId: string | null, status: string) =>
    console.info(JSON.stringify({ route: 'capture', userId, status, ms: Date.now() - startedAt }))

  const token = readBearerToken(request)
  if (!token) {
    log(null, 'unauthorized')
    return responses.unauthorized()
  }

  try {
    const supabase = getSupabaseAdminClient()

    // 1. Token → user
    const { data: connectToken, error: tokenError } = await supabase
      .from('connect_tokens')
      .select('id, user_id')
      .eq('token_hash', await sha256Hex(token))
      .is('revoked_at', null)
      .maybeSingle()
    if (tokenError) throw tokenError
    if (!connectToken) {
      log(null, 'unauthorized')
      return responses.unauthorized()
    }
    const userId = connectToken.user_id

    const capture = await readCaptureRequest(request)
    if (!capture) {
      log(userId, 'bad_request')
      return responses.badRequest()
    }

    // 2. Rate limit dari tabel drafts (memori nggak bisa dipakai di serverless).
    const windowStart = new Date(Date.now() - CAPTURE_RATE_WINDOW_SECONDS * 1000).toISOString()
    const { count, error: countError } = await supabase
      .from('drafts')
      .select('id', { count: 'exact', head: true })
      .eq('connect_token_id', connectToken.id)
      .gt('received_at', windowStart)
    if (countError) throw countError
    if ((count ?? 0) >= CAPTURE_RATE_LIMIT) {
      log(userId, 'rate_limited')
      return responses.rateLimited()
    }

    // 3. Tandai token terpakai
    const { error: touchError } = await supabase
      .from('connect_tokens')
      .update({ last_used_at: new Date().toISOString() })
      .eq('id', connectToken.id)
    if (touchError) throw touchError

    // 4. Parser (fungsi murni) + kunci anti dobel dari waktu struk, bukan waktu terima.
    const parsed = parseReceipt(capture.text)
    if (!hasReceiptEvidence(capture.text, parsed)) {
      log(userId, 'ignored_non_receipt')
      return responses.ignored()
    }
    const parseStatus = getParseStatus(parsed)
    const dedupeKey = await buildDedupeKey(parsed, capture.text)

    // 5. Sudah ada di draft aktif atau transaksi?
    const [draftMatch, transactionMatch] = await Promise.all([
      supabase
        .from('drafts')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('dedupe_key', dedupeKey)
        .in('status', ['pending', 'saved']),
      supabase
        .from('transactions')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('dedupe_key', dedupeKey),
    ])
    if (draftMatch.error) throw draftMatch.error
    if (transactionMatch.error) throw transactionMatch.error
    if ((draftMatch.count ?? 0) > 0 || (transactionMatch.count ?? 0) > 0) {
      log(userId, 'duplicate')
      return responses.duplicate(parsed)
    }

    // 6. Saran pos & rekening. Waktu struk nggak kebaca → pakai capturedAt / waktu terima.
    const suggestion = await suggestForReceipt(supabase, userId, parsed)
    const receipt: ParsedReceipt = parsed.occurredAt
      ? suggestion.receipt
      : { ...suggestion.receipt, occurredAt: capture.capturedAt ?? new Date().toISOString(), confidence: 'low' }

    // 7. Insert draft. Unique violation = request kembar yang balapan → duplicate.
    const { error: insertError } = await supabase.from('drafts').insert({
      user_id: userId,
      connect_token_id: connectToken.id,
      raw_text: capture.text,
      source_app: receipt.sourceApp,
      parse_status: parseStatus,
      parsed: receipt as unknown as Json, // ParsedReceipt = plain object JSON
      suggested_category_id: suggestion.categoryId,
      suggested_wallet_id: suggestion.walletId,
      ref: receipt.ref,
      dedupe_key: dedupeKey,
    })
    if (insertError?.code === UNIQUE_VIOLATION) {
      log(userId, 'duplicate')
      return responses.duplicate(parsed)
    }
    if (insertError) throw insertError

    log(userId, parseStatus)
    if (parseStatus === 'failed') return responses.needsReview()
    return responses.draft({ ...suggestion, receipt }, parseStatus)
  } catch (error) {
    console.error(
      JSON.stringify({
        route: 'capture',
        status: 'error',
        message: error instanceof Error ? error.message : 'unknown',
      }),
    )
    return responses.serverError()
  }
}
