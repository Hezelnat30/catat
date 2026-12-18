import '@tanstack/react-start/server-only'
import {
  CAPTURE_RATE_LIMIT,
  CAPTURE_RATE_WINDOW_SECONDS,
  CAPTURE_TEXT_MAX_LENGTH,
} from '@/constants/app'
import { getSupabaseAdminClient } from '@/integrations/supabase/admin'
import { sha256Hex } from '@/lib/hash'
import type { CaptureRequest, CaptureResponseBody } from '../types'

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
  duplicate: () =>
    reply(200, { status: 'duplicate', title: 'Udah tercatat', body: 'Struk ini udah ada. Nggak dicatat dobel.' }),
  needsReview: () =>
    reply(200, {
      status: 'needs_review',
      title: 'Perlu dicek: nominal nggak kebaca',
      body: 'Draft tetap disimpan. Tap buat isi sendiri.',
    }),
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
 * POST /api/capture (PRD bagian 7.1). F2: **tanpa parser**. Semua capture jadi draft
 * `parse_status = 'failed'` + teks mentah; `dedupe_key` dari hash teks. Parser masuk di F3.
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

    // 4. Tanpa parser: semua dianggap app nggak dikenal, kunci dari hash teks.
    const sourceApp = 'unknown'
    const dedupeKey = `${sourceApp}:${await sha256Hex(capture.text.trim())}`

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
      return responses.duplicate()
    }

    // 6. Saran pos & rekening butuh parser → mulai F3.
    // 7. Insert draft. Unique violation = request kembar yang balapan → duplicate.
    const { error: insertError } = await supabase.from('drafts').insert({
      user_id: userId,
      connect_token_id: connectToken.id,
      raw_text: capture.text,
      source_app: sourceApp,
      parse_status: 'failed',
      dedupe_key: dedupeKey,
    })
    if (insertError?.code === UNIQUE_VIOLATION) {
      log(userId, 'duplicate')
      return responses.duplicate()
    }
    if (insertError) throw insertError

    log(userId, 'needs_review')
    return responses.needsReview()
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
